# Build from the repository root: docker build -f backend/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace shared --workspace backend --no-audit --no-fund
COPY tsconfig.base.json ./
COPY shared shared
COPY backend backend
COPY scripts scripts
RUN npm run build --workspace backend

FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --workspace backend --no-audit --no-fund

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY --from=dependencies /app/node_modules /app/node_modules
COPY --from=build /app/backend/dist ./dist
COPY backend/package.json ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-4000}/api/ready" || exit 1
# Node runs as PID 1 and handles SIGTERM itself (graceful shutdown).
CMD ["node", "--enable-source-maps", "dist/server.js"]
