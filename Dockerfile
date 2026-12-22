FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js sim.js index.html ./
COPY js ./js
COPY lib ./lib
COPY sounds ./sounds
COPY fonts ./fonts
ENV PORT=8095
EXPOSE 8095
USER node
CMD ["node", "server.js"]
