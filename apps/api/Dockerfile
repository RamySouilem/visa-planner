# The API for docker compose. Build from the repo root, because it is a pnpm workspace:
#   docker build -f apps/api/Dockerfile .
FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN corepack enable
WORKDIR /repo

# All dependencies, the Prisma client and the compiled API. docker compose also runs this stage
# once to apply the migrations and the seed, since the Prisma CLI is a dev dependency.
FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @visa-planner/api --ignore-scripts
COPY apps/api apps/api
WORKDIR /repo/apps/api
RUN pnpm prisma:generate && pnpm build
# Only production dependencies for the runtime image.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm --filter @visa-planner/api deploy --prod --legacy --ignore-scripts /out \
    && cp -r dist /out/dist

FROM node:22-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
