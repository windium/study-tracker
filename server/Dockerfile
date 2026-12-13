# Pinned LTS Node image
FROM node:26.15.0-alpine3.25

ENV NODE_ENV=production
WORKDIR /app

# Dependency files first: this layer is reused as long as they do not change
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Then the source (node_modules and .env are kept out by .dockerignore)
COPY --chown=node:node . .

# Run as the unprivileged user that ships with the official image
USER node

EXPOSE 3000
CMD ["node", "server.js"]
