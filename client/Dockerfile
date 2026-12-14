# ---- Stage 1: build the React app ----
FROM node:26.15.0-alpine3.25 AS build
WORKDIR /app

# Dependency files first for layer caching
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Stage 2: serve only the built files with nginx ----
FROM nginx:1.30.9-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
