# Build from the repository root: docker build -f frontend/Dockerfile .
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace shared --workspace frontend --no-audit --no-fund
COPY tsconfig.base.json ./
COPY shared shared
COPY frontend frontend
# Leave blank when this image's Nginx also proxies the API (the default).
ARG VITE_API_URL=""
RUN npm run build --workspace frontend

FROM nginxinc/nginx-unprivileged:stable-alpine
ENV API_UPSTREAM=backend:4000 WS_UPSTREAM=backend:4000 NGINX_ENVSUBST_FILTER=_UPSTREAM$
COPY frontend/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
