FROM node:24-alpine AS build
WORKDIR /r
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
RUN npm ci --workspace @autocheck/api --include-workspace-root=false
COPY packages/core packages/core
COPY apps/api apps/api
RUN npm run build -w @autocheck/api && npm prune --omit=dev --workspace @autocheck/api

FROM node:24-alpine
WORKDIR /app/apps/api
ENV NODE_ENV=production DATA_DIR=/dados
COPY --from=build /r/node_modules /app/node_modules
COPY --from=build /r/packages/core /app/packages/core
COPY --from=build /r/apps/api/package.json ./
COPY --from=build /r/apps/api/dist ./dist
COPY --from=build /r/apps/api/migrations ./migrations
RUN mkdir -p /dados && chown node:node /dados
USER node
VOLUME /dados
EXPOSE 3333
CMD ["node", "dist/main.js"]
