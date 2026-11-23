# Production image: the Vite build served by Nginx. API calls stay same-origin (VITE_API_GATEWAY_URL
# empty) because Traefik routes the API prefixes to the Gateway on the same host.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ENV VITE_API_GATEWAY_URL=""
RUN npm run build

FROM nginx:1.28-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 deploy/40-bizconnect-config.sh /docker-entrypoint.d/40-bizconnect-config.sh
COPY --from=build /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
