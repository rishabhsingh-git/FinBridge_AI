# ============ Builder ============
FROM node:22-alpine AS builder

WORKDIR /repo

RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY libs/db/package.json libs/db/
COPY libs/types/package.json libs/types/

RUN pnpm install --frozen-lockfile=false

# Copy sources without overwriting workspace node_modules from install
COPY libs/db/src libs/db/src
COPY libs/db/tsconfig.json libs/db/
COPY libs/types/src libs/types/src
COPY libs/types/tsconfig.json libs/types/
COPY apps/api/src apps/api/src
COPY apps/api/tsconfig.json apps/api/

RUN pnpm exec tsc -p libs/types/tsconfig.json \
    && pnpm exec tsc -p libs/db/tsconfig.json \
    && pnpm exec tsc -p apps/api/tsconfig.json

# ============ Runtime ============
FROM node:22-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY --from=builder /repo/package.json /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml ./
COPY --from=builder /repo/apps/api/package.json apps/api/
COPY --from=builder /repo/libs/db/package.json libs/db/
COPY --from=builder /repo/libs/types/package.json libs/types/
COPY --from=builder /repo/libs/db/dist libs/db/dist
COPY --from=builder /repo/libs/types/dist libs/types/dist
COPY --from=builder /repo/apps/api/dist apps/api/dist

RUN pnpm install --prod --frozen-lockfile=false --filter @fin-bridge/api...

EXPOSE 4000
WORKDIR /app/apps/api
CMD ["node", "dist/apps/api/src/main.js"]
