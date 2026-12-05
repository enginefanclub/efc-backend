FROM node:22-alpine
RUN apk add --no-cache python3 make g++ pkgconf pixman-dev cairo-dev jpeg-dev pango-dev giflib-dev

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

CMD ["node", "index.js"]
