# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json ./
RUN npm install

COPY tsconfig.json ./
COPY src ./src
COPY prompts ./prompts

RUN npm run build

# Production stage
FROM node:20-alpine AS production

WORKDIR /app

# Install wait-for-it script for service dependency checks
RUN apk add --no-cache bash curl

COPY package.json ./
RUN npm install --production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prompts ./prompts
COPY .env.example ./.env

ENV NODE_ENV=production

# Wait for MySQL and Ollama, then run
CMD ["sh", "-c", "sleep 10 && node dist/index.js"]
