FROM node:20-alpine
WORKDIR /app
COPY server/package.json ./server/
RUN cd server && npm install --production
COPY server/ ./server/
COPY dist-web/ ./dist-web/
EXPOSE 3001
ENV PORT=3001
ENV DATA_DIR=/app/data
VOLUME ["/app/data"]
CMD ["node", "server/index.js"]
