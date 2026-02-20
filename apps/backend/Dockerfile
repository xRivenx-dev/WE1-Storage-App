# syntax=docker/dockerfile:1

FROM oven/bun:1.3.5-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json bun.lock ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/graphql/package.json ./apps/graphql/
COPY apps/mpa/package.json ./apps/mpa/
COPY packages/database/package.json ./packages/database/
RUN bun install --frozen-lockfile --production

FROM base AS build
COPY package.json bun.lock ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/graphql/package.json ./apps/graphql/
COPY apps/mpa/package.json ./apps/mpa/
COPY packages/database/package.json ./packages/database/
RUN bun install --frozen-lockfile
COPY packages/database ./packages/database
COPY apps/backend ./apps/backend

# Production image
FROM base AS runtime

# Create non-root user for security
RUN addgroup --system --gid 1001 app && \
    adduser --system --uid 1001 --ingroup app app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=deps /app/packages/database/node_modules ./packages/database/node_modules

COPY --from=build /app/packages/database ./packages/database

COPY --from=build /app/apps/backend/src ./apps/backend/src
COPY --from=build /app/apps/backend/package.json ./apps/backend/
COPY --from=build /app/apps/backend/drizzle.config.ts ./apps/backend/
COPY --from=build /app/apps/backend/tsconfig.json ./apps/backend/

COPY --from=build /app/package.json ./

RUN mkdir -p /app/data && chown -R app:app /app

USER app

WORKDIR /app/apps/backend

# Environment variables
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

EXPOSE 3000

CMD ["bun", "run", "src/index.ts"]
