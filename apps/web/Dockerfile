# ============ Builder ============
FROM node:22-alpine AS builder

WORKDIR /repo

RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
ARG NEXT_PUBLIC_APP_NAME=FinBridge
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL \
    NEXT_PUBLIC_APP_NAME=$NEXT_PUBLIC_APP_NAME

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY libs/types/package.json libs/types/

RUN pnpm install --frozen-lockfile=false

COPY libs/types/src libs/types/src
COPY libs/types/tsconfig.json libs/types/
COPY apps/web/public apps/web/public
COPY apps/web/next.config.mjs apps/web/
COPY apps/web/postcss.config.mjs apps/web/
COPY apps/web/tailwind.config.ts apps/web/
COPY apps/web/tsconfig.json apps/web/
COPY apps/web/src apps/web/src
COPY apps/web/next-env.d.ts apps/web/

RUN pnpm exec tsc -p libs/types/tsconfig.json

WORKDIR /repo/apps/web
RUN pnpm exec next build

# ============ Runtime ============
FROM node:22-alpine AS runtime

WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@10.0.0 --activate

COPY --from=builder /repo/package.json /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml ./
COPY --from=builder /repo/apps/web/package.json apps/web/
COPY --from=builder /repo/libs/types libs/types

RUN pnpm install --prod --frozen-lockfile=false --filter @fin-bridge/web...

COPY --from=builder /repo/apps/web/.next apps/web/.next
COPY --from=builder /repo/apps/web/public apps/web/public
COPY --from=builder /repo/apps/web/next.config.mjs apps/web/

EXPOSE 3000
WORKDIR /app/apps/web
CMD ["pnpm", "start"]
