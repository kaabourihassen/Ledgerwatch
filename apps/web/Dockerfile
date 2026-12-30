# Web image: Vite build served by nginx. Build from the repository root:
#   docker build -f apps/web/Dockerfile .
# No secrets: only public-by-design VITE_* build args are accepted (see .env.example).

FROM node:24.24.0-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json .npmrc tsconfig.base.json tsconfig.json ./
COPY apps ./apps
COPY packages ./packages
RUN npm ci --ignore-scripts
# Public-by-design build-time variables only (none are used yet).
# ARG VITE_EXAMPLE_PUBLIC_VALUE
RUN npm run build --workspace @ledgerwatch/web

# Unprivileged nginx (runs as uid 101, listens on 8080). busybox wget is included for the healthcheck.
FROM nginxinc/nginx-unprivileged:1.28.0-alpine AS runtime
# The official entrypoint renders /etc/nginx/templates/*.template with envsubst at start-up.
# The filter limits substitution to API_UPSTREAM_* so nginx's own $variables are never touched.
ENV NGINX_ENVSUBST_FILTER="^API_UPSTREAM_" \
    API_UPSTREAM_HOST=api \
    API_UPSTREAM_PORT=3000
COPY apps/web/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
