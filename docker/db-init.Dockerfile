# syntax=docker/dockerfile:1.6
# One-shot TypeORM schema + seed. Build only when needed: pnpm docker:db:init:build
FROM node:22-alpine

WORKDIR /repo

RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY libs/db/package.json libs/db/
COPY libs/db/tsconfig.json libs/db/
COPY libs/db/src libs/db/src

RUN pnpm install --frozen-lockfile=false --filter @fin-bridge/db...

CMD ["sh", "-c", "pnpm --filter @fin-bridge/db schema:sync && pnpm --filter @fin-bridge/db seed"]
