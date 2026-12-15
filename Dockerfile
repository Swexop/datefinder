# DateFinder: arayüz ve sunucu tek konteynerde. Kayıtlar /data altında (kalıcı disk bağlayın).
# Derleme: docker build -t datefinder .
# Çalıştırma: docker run -p 4000:4000 --env-file server/.env -v datefinder-data:/data datefinder

FROM node:22-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-slim
ENV NODE_ENV=production \
    PORT=4000 \
    DATA_DIR=/data
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY server/ ./
COPY --from=client /app/client/dist /app/client/dist
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 4000
CMD ["node", "index.js"]
