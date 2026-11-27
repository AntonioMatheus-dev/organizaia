#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -f .env ]; then
    cp .env.example .env
    echo "Arquivo .env criado. Edite JWT_SECRET, POSTGRES_PASSWORD, DOMAIN, GEMINI_API_KEY e SMTP antes de continuar."
    exit 1
fi

docker compose -f docker-compose.prod.yml pull
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
