import {spawn, type ChildProcess} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express, {type Request, type Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PY_HOST = '127.0.0.1';
const PY_PORT = Number(process.env.PY_PORT || 8001);
const PY_BASE_URL = `http://${PY_HOST}:${PY_PORT}`;

let pythonProcess: ChildProcess | null = null;

function startPythonBackend(): ChildProcess {
  const scriptPath = path.resolve(__dirname, 'backend', 'app.py');
  const pythonBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
  const child = spawn(pythonBin, [scriptPath], {
    env: {
      ...process.env,
      PY_HOST,
      PY_PORT: String(PY_PORT),
      PYTHONUNBUFFERED: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: false,
  });

  child.on('error', (err) => {
    console.error(`[server] Failed to start Python backend (${pythonBin}):`, err);
    pythonProcess = null;
  });

  child.stdout?.on('data', (chunk: Buffer) => {
    process.stdout.write(chunk);
  });
  child.stderr?.on('data', (chunk: Buffer) => {
    process.stderr.write(chunk);
  });
  child.on('exit', (code, signal) => {
    console.log(`[server] Python backend exited (code=${code}, signal=${signal})`);
    pythonProcess = null;
  });

  pythonProcess = child;
  return child;
}

async function waitForPythonReady(timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${PY_BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // Backend still binding
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
}

async function proxyToPython(req: Request, res: Response): Promise<void> {
  // Ensure Python backend is alive
  if (!pythonProcess) {
    startPythonBackend();
    await waitForPythonReady(3000);
  }

  // Strictly build target against fixed loopback Python server
  const targetUrl = new URL(req.originalUrl, PY_BASE_URL);
  if (targetUrl.origin !== PY_BASE_URL || !targetUrl.pathname.startsWith('/api/')) {
    res.status(400).json({error: 'Ruta de API no permitida.'});
    return;
  }

  const headers: Record<string, string> = {};
  if (req.headers['content-type']) {
    headers['content-type'] = String(req.headers['content-type']);
  }
  const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
  headers['x-forwarded-for'] = clientIp;

  let body: string | undefined;
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    body = JSON.stringify(req.body ?? {});
    headers['content-type'] = 'application/json';
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });
    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    res.status(upstream.status).setHeader('Content-Type', contentType).send(text);
  } catch (err) {
    console.error('[server] Error proxying request to Python backend:', err);
    res.status(502).json({error: 'El backend de Python no está disponible en este momento.'});
  }
}

async function bootstrap(): Promise<void> {
  startPythonBackend();
  await waitForPythonReady();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '32kb'}));

  app.use('/api', (req, res) => {
    void proxyToPython(req, res);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] ISAPPRO app running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    if (pythonProcess) {
      pythonProcess.kill('SIGTERM');
    }
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

void bootstrap();
