FROM node:20-alpine
WORKDIR /app

RUN apk add --no-cache python3 py3-pip make g++ ffmpeg && \
    pip3 install --break-system-packages yt-dlp

COPY package*.json ./
RUN npm install --only=production

COPY index.js .
RUN mkdir -p /app/files /app/data
EXPOSE 3001
CMD ["node", "index.js"]
