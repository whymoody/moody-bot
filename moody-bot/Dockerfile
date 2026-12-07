FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY patches/ ./patches/
RUN npm ci --omit=dev

COPY . .

CMD ["npm", "start"]
