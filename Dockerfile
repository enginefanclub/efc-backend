FROM node:26.15.1-alpine AS build-node
RUN apk add --no-cache python3 make g++ pkgconf pixman-dev cairo-dev jpeg-dev pango-dev giflib-dev
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=cache,target=/root/.cache/node-gyp \
    npm ci

FROM node:26.15.1-alpine
RUN apk add --no-cache pixman cairo jpeg pango giflib
WORKDIR /app
COPY --from=build-node /app/node_modules ./node_modules
COPY . .
CMD ["node", "index.js"]
