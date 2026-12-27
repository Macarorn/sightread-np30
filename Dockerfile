# --- build: compile the SPA with Node (the Bun runtime picks a react-dom build that breaks
# react-router's prerender step); Bun is only used to install deps and fetch the soundfonts ---
FROM node:22-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tar \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g bun@1
WORKDIR /app
COPY package.json bun.lockb ./
RUN bun install
COPY . .
RUN bun scripts/download-soundfonts.ts && node node_modules/@react-router/dev/bin.js build

# --- run: tiny static server ---
FROM nginx:alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build/client /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
