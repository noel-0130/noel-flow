# syntax=docker/dockerfile:1
# API image (NestJS). Built from the repository root so pnpm workspace
# dependencies such as @devflow/typescript-config can be resolved.
FROM node:22-bookworm-slim

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1

# bcrypt may fall back to compiling from source when no prebuilt binary matches.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ openssl \
    && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /repo

# Install dependencies from workspace manifests first for better layer caching.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/api/prisma ./apps/api/prisma
RUN pnpm install --frozen-lockfile --filter @devflow/api...

# Copy the shared config package and the API sources.
COPY packages/typescript-config ./packages/typescript-config
COPY apps/api ./apps/api

RUN pnpm --filter @devflow/api prisma:generate \
    && pnpm --filter @devflow/api build

ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001
WORKDIR /repo/apps/api

# Apply pending migrations, then replace the shell with Node so PID 1 receives
# SIGTERM/SIGINT and the Nest graceful-shutdown handler can run.
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && exec node dist/main.js"]
