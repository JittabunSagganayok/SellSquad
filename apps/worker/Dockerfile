# Cloud Production Dockerfile for @sellsquad/worker (Crawlee + Playwright ready)
FROM mcr.microsoft.com/playwright:v1.51.0-noble

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.34.9 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml turbo.json tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker

RUN pnpm install --frozen-lockfile --filter @sellsquad/worker...
RUN pnpm --filter @sellsquad/worker build

ENV NODE_ENV=production
ENV PLAYWRIGHT_USE_BUNDLED_CHROMIUM=1

CMD ["node", "apps/worker/dist/index.js"]
