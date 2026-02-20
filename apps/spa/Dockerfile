# syntax=docker/dockerfile:1

FROM oven/bun:1.3.5-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json* ./
RUN bun install --frozen-lockfile --production

FROM base AS build
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile
COPY --exclude=node_modules . .
RUN bun run build

FROM caddy:2-alpine AS runtime

COPY --from=build /app/dist /usr/share/caddy

RUN printf '#!/bin/sh\n\
set -e\n\
CONFIG_FILE="/usr/share/caddy/config.js"\n\
API_BASE="${API_BASE:-http://localhost:3000}"\n\
echo "window.__CONFIG__ = { API_BASE: \"$API_BASE\" };" > "$CONFIG_FILE"\n\
exec "$@"\n' > /docker-entrypoint.sh && chmod +x /docker-entrypoint.sh

RUN printf '{\n\
    admin off\n\
}\n\
\n\
:80 {\n\
    root * /usr/share/caddy\n\
    file_server\n\
    \n\
    # Handle SPA routing (the try_files equivalent)\n\
    try_files {path} {path}/ /index.html\n\
    \n\
    # Cache static assets\n\
    @static {\n\
        path *.js *.css *.png *.jpg *.jpeg *.gif *.ico *.svg *.woff *.woff2 *.ttf\n\
    }\n\
    header @static Cache-Control "public, max-age=31536000, immutable"\n\
    \n\
    # Ensure config.js is never cached\n\
    @nocache {\n\
        path /config.js\n\
    }\n\
    header @nocache Cache-Control "no-store, no-cache, must-revalidate"\n\
}' > /etc/caddy/Caddyfile

EXPOSE 80

ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
