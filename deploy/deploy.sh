#!/bin/bash

##############################################################################
# DEPLOY ISAPPRO (isappro.raevsi.cl)
# Stack: React (Vite en raíz) + Backend Python (PostgreSQL / SQLite fallback)
# Seguro para servidores Nginx multi-app: no toca configuraciones ni puertos
# de otras aplicaciones existentes.
##############################################################################

set -euo pipefail

START_TIME=$(date +%s)

RED="\033[0;31m"
GREEN="\033[0;32m"
YELLOW="\033[1;33m"
BLUE="\033[0;34m"
CYAN="\033[0;36m"
NC="\033[0m"

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT_NAME=$(basename "$PROJECT_DIR")
DOMAIN="isappro.raevsi.cl"
SERVICE_NAME="isappro-api"

BACKEND_DIR="$PROJECT_DIR/backend"
ROOT_DIST_DIR="$PROJECT_DIR/dist"
DEPLOY_DIR="$PROJECT_DIR/deploy"
LOG_DIR="$PROJECT_DIR/logs"
BACKUP_DIR="$PROJECT_DIR/backup"

NGINX_ROOT="/var/www/html/$DOMAIN"
NGINX_AVAIL="/etc/nginx/sites-available/$DOMAIN"
NGINX_ENABLED="/etc/nginx/sites-enabled/$DOMAIN"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"

mkdir -p "$DEPLOY_DIR" "$LOG_DIR" "$BACKUP_DIR"

DATE=$(date +"%Y-%m-%d_%H-%M-%S")
LOG_FILE="$LOG_DIR/deploy-$DATE.log"
exec > >(tee -a "$LOG_FILE") 2>&1

echo ""
echo -e "${CYAN}====================================================${NC}"
echo -e "${GREEN}          DEPLOY $DOMAIN ($PROJECT_NAME)${NC}"
echo -e "${CYAN}====================================================${NC}"
echo ""
echo -e "${BLUE}Repositorio:${NC} $PROJECT_DIR"
echo -e "${BLUE}Usuario:${NC} $(whoami)"
echo -e "${BLUE}Fecha:${NC} $(date)"

############################################
# 1. ACTUALIZACIÓN GIT
############################################

echo ""
echo -e "${YELLOW}>> Actualizando repositorio...${NC}"

cd "$PROJECT_DIR"
TARGET_BRANCH="${TARGET_BRANCH:-${DEPLOY_BRANCH:-main}}"
echo "Rama objetivo: $TARGET_BRANCH"

git fetch origin "$TARGET_BRANCH" 2>/dev/null || git fetch origin 2>/dev/null || true
git checkout "$TARGET_BRANCH" 2>/dev/null || git checkout -B "$TARGET_BRANCH" "origin/$TARGET_BRANCH" 2>/dev/null || true
git reset --hard "origin/$TARGET_BRANCH" 2>/dev/null || git reset --hard HEAD || true
git clean -fd deploy/ || true

CURRENT_BRANCH=$(git branch --show-current || echo "$TARGET_BRANCH")
NEW_COMMIT=$(git rev-parse --short HEAD)
echo "Commit desplegado: $NEW_COMMIT ($CURRENT_BRANCH)"

############################################
# 2. SELECCIÓN DE PUERTO SIN COLISIÓN
############################################

echo ""
echo -e "${YELLOW}>> Resolviendo puerto interno libre para $SERVICE_NAME...${NC}"

APP_PORT=""

# 2a. Si ya existe un proxy_pass en la configuración Nginx de isappro.raevsi.cl, reutilizarlo
if [ -f "$NGINX_AVAIL" ]; then
    APP_PORT=$(grep -oE 'proxy_pass[[:space:]]+http://127\.0\.0\.1:[0-9]+' "$NGINX_AVAIL" | head -n1 | grep -oE '[0-9]+$' || true)
fi

# 2b. Si no hay vhost aún pero existe PY_PORT en backend/.env, verificar que no esté ocupado por otra app en Nginx
if [ -z "$APP_PORT" ] && [ -f "$BACKEND_DIR/.env" ]; then
    ENV_PORT=$(sudo grep -E '^PY_PORT=' "$BACKEND_DIR/.env" 2>/dev/null | head -n1 | cut -d= -f2 | tr -d '[:space:]"' || true)
    if [ -n "$ENV_PORT" ]; then
        OTHER_NGINX=$(grep -rnE "127\.0\.0\.1:${ENV_PORT}\b" /etc/nginx/sites-enabled/ 2>/dev/null | grep -v "$DOMAIN" || true)
        if [ -z "$OTHER_NGINX" ]; then
            APP_PORT="$ENV_PORT"
        fi
    fi
fi

# 2c. Buscar el primer puerto libre entre 8010 y 8099 (evitando 8000-8009 de otras apps)
if [ -z "$APP_PORT" ]; then
    LISTENING_PORTS=$(ss -ltnH 2>/dev/null | awk '{print $4}' | grep -oE '[0-9]+$' || true)
    for P in $(seq 8010 8099); do
        if echo "$LISTENING_PORTS" | grep -qx "$P"; then
            continue
        fi
        if grep -rqE "127\.0\.0\.1:${P}\b" /etc/nginx/ 2>/dev/null; then
            continue
        fi
        APP_PORT="$P"
        break
    done
fi

if [ -z "$APP_PORT" ]; then
    echo -e "${RED}ERROR: No se encontró un puerto libre en el rango 8010-8099.${NC}"
    exit 1
fi

echo -e "${GREEN}Puerto asignado para $SERVICE_NAME: 127.0.0.1:$APP_PORT${NC}"

############################################
# 3. SINCRONIZACIÓN DE backend/.env (AISLADO DE VITE BUILD)
############################################

echo ""
echo -e "${YELLOW}>> Sincronizando archivo backend/.env de $DOMAIN...${NC}"

chmod 755 "$PROJECT_DIR"
# Eliminar posible .env en la raíz para evitar que Vite intente leer secretos de backend
sudo rm -f "$PROJECT_DIR/.env"

ENV_FILE="$BACKEND_DIR/.env"
if [ ! -f "$ENV_FILE" ] && [ -f "$PROJECT_DIR/.env.example" ]; then
    sudo cp "$PROJECT_DIR/.env.example" "$ENV_FILE"
fi
if [ -f "$ENV_FILE" ]; then
    sudo chown "$(whoami):$(whoami)" "$ENV_FILE"
fi

PY_HOST="127.0.0.1" PY_PORT="$APP_PORT" python3 "$BACKEND_DIR/scripts/sync_env.py" "$ENV_FILE"
sudo chown www-data:www-data "$ENV_FILE"
sudo chmod 640 "$ENV_FILE"

############################################
# 4. BACKEND PYTHON + VENV + POSTGRESQL
############################################

echo ""
echo -e "${YELLOW}>> Configurando Backend Python...${NC}"

cd "$BACKEND_DIR"

ACTIVE_VENV="$BACKEND_DIR/venv"
if ! "$ACTIVE_VENV/bin/python" -c "import sys; sys.exit(0)" 2>/dev/null; then
    echo "Creando entorno virtual en $ACTIVE_VENV..."
    rm -rf "$ACTIVE_VENV" "$BACKEND_DIR/.venv" 2>/dev/null || true
    python3 -m venv "$ACTIVE_VENV"
fi

rm -rf "$BACKEND_DIR/.venv" 2>/dev/null || true
ln -sfn "$ACTIVE_VENV" "$BACKEND_DIR/.venv" || true

"$ACTIVE_VENV/bin/pip" install --upgrade pip
"$ACTIVE_VENV/bin/pip" install -r "$BACKEND_DIR/requirements.txt"

chmod -R a+rX "$ACTIVE_VENV" 2>/dev/null || true
chmod +x "$ACTIVE_VENV/bin/"* 2>/dev/null || true
sudo chown -R www-data:www-data "$BACKEND_DIR"

echo "Validando inicialización de base de datos..."
sudo -u www-data "$ACTIVE_VENV/bin/python" -c "import sys; sys.path.insert(0, '$BACKEND_DIR'); import app; app.init_db(); print('DB_INIT_OK:', 'PostgreSQL' if app.USE_POSTGRES else 'SQLite3', 'schema=' + app.DB_SCHEMA)"

############################################
# 5. SERVICIO SYSTEMD (AISLADO)
############################################

echo ""
echo -e "${YELLOW}>> Configurando servicio systemd $SERVICE_NAME...${NC}"

sudo tee "$SERVICE_FILE" >/dev/null <<EOF
[Unit]
Description=ISAPPRO Contact Backend API ($DOMAIN)
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=$BACKEND_DIR
EnvironmentFile=$BACKEND_DIR/.env
Environment=PYTHONUNBUFFERED=1
ExecStart=$ACTIVE_VENV/bin/python $BACKEND_DIR/app.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable "$SERVICE_NAME"
sudo systemctl restart "$SERVICE_NAME"

HEALTH_OK=false
for attempt in $(seq 1 15); do
    HTTP_CODE=$(curl -s -o /tmp/isappro_health.json -w "%{http_code}" "http://127.0.0.1:${APP_PORT}/api/health" 2>/dev/null || echo "000")
    if [ "$HTTP_CODE" = "200" ]; then
        echo -e "${GREEN}Backend saludable en 127.0.0.1:${APP_PORT}: $(cat /tmp/isappro_health.json)${NC}"
        HEALTH_OK=true
        break
    fi
    sleep 1
done

if [ "$HEALTH_OK" = false ]; then
    echo -e "${RED}ERROR: El servicio $SERVICE_NAME no respondió 200 en 127.0.0.1:${APP_PORT}/api/health.${NC}"
    sudo journalctl -u "$SERVICE_NAME" -n 40 --no-pager || true
    exit 1
fi

############################################
# 6. FRONTEND REACT (BUILD + PUBLICACIÓN)
############################################

echo ""
echo -e "${YELLOW}>> Compilando Frontend React...${NC}"

cd "$PROJECT_DIR"
npm install --legacy-peer-deps
rm -rf "$ROOT_DIST_DIR"
npm run build

if [ ! -f "$ROOT_DIST_DIR/index.html" ]; then
    echo -e "${RED}ERROR: No se generó dist/index.html${NC}"
    exit 1
fi

mkdir -p "$BACKUP_DIR/$DATE"
if [ -d "$NGINX_ROOT" ]; then
    sudo cp -R "$NGINX_ROOT"/. "$BACKUP_DIR/$DATE/" 2>/dev/null || true
fi

sudo mkdir -p "$NGINX_ROOT"
sudo rm -rf "$NGINX_ROOT"/*
sudo cp -R "$ROOT_DIST_DIR"/* "$NGINX_ROOT"/
sudo chown -R www-data:www-data "$NGINX_ROOT"

############################################
# 7. NGINX VIRTUAL HOST (SIN TOCAR OTRAS APPS)
############################################

echo ""
echo -e "${YELLOW}>> Configurando Nginx para $DOMAIN...${NC}"

EXISTING_VHOST=$(grep -rlE "server_name[[:space:]]+.*\b${DOMAIN}\b" /etc/nginx/sites-enabled/ 2>/dev/null | head -n1 || true)

CREATED_NEW_VHOST=false
if [ -z "$EXISTING_VHOST" ]; then
    sudo tee "$NGINX_AVAIL" >/dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    root $NGINX_ROOT;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:$APP_PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF
    sudo ln -sfn "$NGINX_AVAIL" "$NGINX_ENABLED"
    CREATED_NEW_VHOST=true
    echo "VirtualHost creado en $NGINX_AVAIL -> $NGINX_ENABLED"
else
    echo "VirtualHost existente detectado: $EXISTING_VHOST (se mantiene intacto)"
fi

if ! sudo nginx -t; then
    echo -e "${RED}ERROR: nginx -t falló. Revirtiendo cambios de vhost propios...${NC}"
    if [ "$CREATED_NEW_VHOST" = true ]; then
        sudo rm -f "$NGINX_ENABLED" "$NGINX_AVAIL"
    fi
    exit 1
fi

sudo systemctl reload nginx

if command -v certbot >/dev/null 2>&1 && [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
    echo "Intentando emitir certificado SSL con Certbot para $DOMAIN..."
    sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect || \
        echo -e "${YELLOW}Aviso: Certbot no pudo emitir SSL automáticamente en este momento (verifica DNS/80).${NC}"
fi

############################################
# 8. VERIFICACIÓN FINAL VÍA NGINX
############################################

echo ""
echo -e "${YELLOW}>> Verificación final vía Nginx ($DOMAIN)...${NC}"

NGINX_HTML_CODE=$(curl -skL --resolve "${DOMAIN}:80:127.0.0.1" --resolve "${DOMAIN}:443:127.0.0.1" -o /dev/null -w "%{http_code}" "http://${DOMAIN}/")
NGINX_API_CODE=$(curl -skL --resolve "${DOMAIN}:80:127.0.0.1" --resolve "${DOMAIN}:443:127.0.0.1" -o /tmp/isappro_nginx_health.json -w "%{http_code}" "http://${DOMAIN}/api/health")
echo "GET / -> HTTP $NGINX_HTML_CODE"
echo "GET /api/health -> HTTP $NGINX_API_CODE | $(cat /tmp/isappro_nginx_health.json 2>/dev/null || true)"

if [ "$NGINX_HTML_CODE" != "200" ] || [ "$NGINX_API_CODE" != "200" ]; then
    echo -e "${RED}ERROR: La verificación a través de Nginx no devolvió 200.${NC}"
    exit 1
fi

END_TIME=$(date +%s)
SECONDS_TOTAL=$((END_TIME - START_TIME))

echo ""
echo -e "${GREEN}====================================================${NC}"
echo -e "${GREEN}DEPLOY $DOMAIN FINALIZADO CORRECTAMENTE${NC}"
echo -e "${GREEN}====================================================${NC}"
echo "Dominio  : https://$DOMAIN"
echo "Branch   : $CURRENT_BRANCH"
echo "Commit   : $NEW_COMMIT"
echo "Puerto   : 127.0.0.1:$APP_PORT ($SERVICE_NAME)"
echo "Duración : ${SECONDS_TOTAL}s"
echo "Log      : $LOG_FILE"
echo -e "${GREEN}====================================================${NC}"
