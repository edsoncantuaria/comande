# syntax=docker/dockerfile:1
# Imagem de produção do Comandê: build do front e do servidor, runtime só com dependências de produção.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY --from=build --chown=node:node /app/dist dist
COPY --chown=node:node migrations migrations
COPY --from=deps --chown=node:node /app/node_modules node_modules
COPY --chown=node:node docker/entrypoint.sh docker/entrypoint.sh
RUN mkdir -p /data/uploads \
    && chown node:node /data \
    && chmod +x docker/entrypoint.sh
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
ENTRYPOINT ["docker/entrypoint.sh"]
