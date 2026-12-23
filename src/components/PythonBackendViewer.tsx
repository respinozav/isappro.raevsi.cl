import {useEffect, useState} from 'react';
import {Check, Copy, Terminal} from 'lucide-react';
import type {BackendSourceResponse} from '../types/contact';

type BackendTab = 'stdlib' | 'fastapi';

export function PythonBackendViewer() {
  const [tab, setTab] = useState<BackendTab>('stdlib');
  const [source, setSource] = useState<BackendSourceResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch('/api/backend-source');
        if (!res.ok) return;
        const data = (await res.json()) as BackendSourceResponse;
        if (!cancelled) {
          setSource(data);
        }
      } catch {
        // Ignore if unavailable
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentCode =
    tab === 'stdlib'
      ? source?.stdlib || '# Cargando backend/app.py...'
      : source?.fastapi || '# Cargando backend/fastapi_version.py...';

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }

  return (
    <section id="backend-python" className="scroll-mt-24">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#0AA35F]">04. Arquitectura Python</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#102845] [text-wrap:balance]">
            Backend en Python listo para producción
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Consultas PostgreSQL parametrizadas</span>
          <span aria-hidden="true">·</span>
          <span>Validación estricta de campos</span>
          <span aria-hidden="true">·</span>
          <span>Límite de tasa por IP</span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[#0B1D33] text-slate-100 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 px-5 py-3.5 bg-[#102845]">
          <div
            role="tablist"
            aria-label="Seleccionar archivo backend Python"
            className="inline-flex items-center gap-1 rounded-lg bg-[#0B1D33] p-1 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stdlib'}
              onClick={() => setTab('stdlib')}
              className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap ${
                tab === 'stdlib'
                  ? 'bg-[#0AA35F] text-white font-medium'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              backend/app.py
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'fastapi'}
              onClick={() => setTab('fastapi')}
              className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap ${
                tab === 'fastapi'
                  ? 'bg-[#0AA35F] text-white font-medium'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              backend/fastapi_version.py
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar código
              </>
            )}
          </button>
        </div>

        <div className="border-b border-white/10 px-5 py-3 flex flex-wrap items-center gap-3 text-xs text-slate-300 bg-[#0D213B]">
          <Terminal className="h-3.5 w-3.5 text-[#F4A51C] shrink-0" aria-hidden="true" />
          <span className="font-mono">
            {tab === 'stdlib'
              ? 'python backend/app.py  # Activo ahora en esta aplicación (PostgreSQL esquema bdisappro)'
              : 'uvicorn backend.fastapi_version:app --host 0.0.0.0 --port 8001 --reload'}
          </span>
        </div>

        <pre className="max-h-[420px] overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
          <code>{currentCode}</code>
        </pre>
      </div>
    </section>
  );
}
