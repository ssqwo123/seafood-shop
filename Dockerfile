FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN mkdir -p /app/data /app/public/images

EXPOSE ${PORT:-3000}

CMD ["node", "server/server.js"]
