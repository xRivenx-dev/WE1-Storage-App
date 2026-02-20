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
COPY apps/graphql ./apps/graphql

FROM base AS runtime

RUN addgroup --system --gid 1001 app && \
    adduser --system --uid 1001 --ingroup app app

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/graphql/node_modules ./apps/graphql/node_modules
COPY --from=deps /app/packages/database/node_modules ./packages/database/node_modules

COPY --from=build /app/packages/database ./packages/database

COPY --from=build /app/apps/graphql/src ./apps/graphql/src
COPY --from=build /app/apps/graphql/package.json ./apps/graphql/
COPY --from=build /app/apps/graphql/drizzle.config.ts ./apps/graphql/
COPY --from=build /app/apps/graphql/tsconfig.json ./apps/graphql/

COPY --from=build /app/package.json ./

RUN mkdir -p /app/data && chown -R app:app /app

USER app

WORKDIR /app/apps/graphql

ENV NODE_ENV=production
ENV GRAPHQL_PORT=4000
ENV HOSTNAME=0.0.0.0
ENV DB_ENGINE=postgres
ENV AUTO_MIGRATE=true

EXPOSE 4000

CMD ["bun", "run", "src/index.ts"]
