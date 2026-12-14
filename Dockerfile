# Production image that also enables the Social Video Downloader (needs yt-dlp on the server).
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 ca-certificates curl ffmpeg \
 && curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
 && chmod a+rx /usr/local/bin/yt-dlp && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
CMD ["npm", "start"]
