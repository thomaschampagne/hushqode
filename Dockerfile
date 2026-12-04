# syntax=docker/dockerfile:1

FROM oven/bun:1.4.5-alpine@sha256:da816670775f4c2b4e990b6b1847cf5540dcdc721a42033dd331ce7a88ba6a3b AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ARG VITE_APP_VERSION=0.0.0-dev
ARG GIT_SHA=local
ENV BASE_PATH=/ \
    VITE_APP_VERSION=${VITE_APP_VERSION} \
    GITHUB_SHA=${GIT_SHA}
RUN bun run build

FROM nginxinc/nginx-unprivileged:1.31.7-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e
ARG VITE_APP_VERSION=0.0.0-dev
ARG GIT_SHA=local
ARG BUILD_DATE=unknown
LABEL org.opencontainers.image.title="Hushqode" \
      org.opencontainers.image.description="Offline QR generator and local secret transfer." \
      org.opencontainers.image.version="${VITE_APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_SHA}" \
      org.opencontainers.image.created="${BUILD_DATE}"
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/client /usr/share/nginx/html
EXPOSE 8080
