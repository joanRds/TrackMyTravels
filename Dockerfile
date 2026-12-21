# Image multi-architecture (amd64 / arm64 pour Raspberry Pi) : les images
# officielles node sont multi-arch, docker choisit la bonne automatiquement.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    MIGRATIONS_DIR=/app/migrations \
    NUXT_UPLOAD_DIR=/data/uploads
COPY --from=build /app/.output ./.output
COPY --from=build /app/server/database/migrations ./migrations
RUN mkdir -p /data/uploads && chown -R node:node /data
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
