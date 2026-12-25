FROM node:22-alpine AS derle
WORKDIR /src
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY packages/dil/package.json packages/dil/
COPY packages/engine/package.json packages/engine/
COPY packages/exporters/package.json packages/exporters/
COPY packages/geometry/package.json packages/geometry/
COPY packages/nesting/package.json packages/nesting/
COPY packages/planner/package.json packages/planner/
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY packages packages
COPY apps apps
# SITE_URL: sitenin dış adresi (paylaşım resmi ve asıl adres için). SITE_PATH: sitenin sunulduğu yol.
ARG SITE_URL=""
ARG SITE_PATH=/
RUN SITE_URL="$SITE_URL" SITE_PATH="$SITE_PATH" npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=derle /src/apps/web/dist /usr/share/nginx/html
EXPOSE 8080
