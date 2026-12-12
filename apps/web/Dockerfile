# syntax=docker/dockerfile:1
# Web image (Next.js). Built from the repository root so pnpm workspace
# dependencies such as @devflow/typescript-config can be resolved.
FROM node:22-bookworm-slim

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NEXT_TELEMETRY_DISABLED=1

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /repo

# Install dependencies from workspace manifests first for better layer caching.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json ./
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile --filter @devflow/web...

# Copy the shared config package and the web sources.
COPY packages/typescript-config ./packages/typescript-config
COPY apps/web ./apps/web

ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ARG NEXT_PUBLIC_SENTRY_DSN=
ARG NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE=0.2
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
ENV NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE=$NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE

# Webpack avoids Turbopack symlink issues with pnpm's node_modules layout.
RUN pnpm --filter @devflow/web exec next build --webpack

ENV NODE_ENV=production
EXPOSE 3000
WORKDIR /repo/apps/web

CMD ["pnpm", "start"]
