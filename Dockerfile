# Tijdperken in één doosje: het spel zelf en de server om samen te spelen.
# Starten gaat het makkelijkst met: docker compose up -d --build (zie docker-compose.yml en README.md).

# Stap 1: alles bouwen
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm run build:server

# Stap 2: alleen wat nodig is om te draaien (de server heeft geen node_modules nodig)
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=8080
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
# Hier bewaart de server jullie spellen
RUN mkdir -p /data && chown node:node /data
VOLUME /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/api/info || exit 1
CMD ["node", "dist-server/main.js"]
