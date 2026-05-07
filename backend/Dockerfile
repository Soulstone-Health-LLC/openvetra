FROM node:24-slim

# Install libcurl4 required by mongodb-memory-server's mongod binary (dev/test)
RUN apt-get update -qq && apt-get install -y --no-install-recommends libcurl4 && rm -rf /var/lib/apt/lists/*

WORKDIR /usr/src/app

COPY package*.json .

RUN npm ci

COPY . .

EXPOSE 3001

CMD ["npm", "start"]