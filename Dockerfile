# syntax=docker/dockerfile:1
# Production images for RentSource. Two targets:
#   api  - the Node API (runs migrations and reference data on start, then serves /api)
#   web  - Caddy: HTTPS, the built website, and /api + /uploads passed to the API
# Built by docker-compose.prod.yml; see DEPLOYMENT.md.

ARG NODE_IMAGE=node:22-bookworm-slim

# ---- All dependencies, for building ---------------------------------------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci

# ---- Build shared, backend and frontend -----------------------------------------------
FROM deps AS build
COPY tsconfig.base.json ./
COPY shared shared
COPY backend backend
COPY frontend frontend
RUN npm run build

# ---- Only what the API needs at runtime -----------------------------------------------
FROM ${NODE_IMAGE} AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --workspace=@rentsource/backend --workspace=@rentsource/shared \
  && mkdir -p backend/node_modules shared/node_modules

# ---- API --------------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production \
    PORT=4000 \
    UPLOAD_DIR=/data/uploads
WORKDIR /app
COPY --from=prod-deps /app/package.json ./
COPY --from=prod-deps /app/node_modules node_modules
COPY --from=prod-deps /app/shared/node_modules shared/node_modules
COPY --from=prod-deps /app/backend/node_modules backend/node_modules
COPY --from=build /app/shared/package.json shared/
COPY --from=build /app/shared/dist shared/dist
COPY --from=build /app/backend/package.json backend/
COPY --from=build /app/backend/dist backend/dist
# The built page template: the API fills in each page's title, description and content for search engines.
COPY --from=build /app/frontend/dist/index.html frontend/dist/index.html
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
WORKDIR /app/backend
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Migrations and reference data are safe to run on every start; then the server replaces the shell.
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/db/seed/index.js && exec node dist/server.js"]

# ---- Web: Caddy with the built website -----------------------------------------------------
FROM caddy:2.10-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist /srv
