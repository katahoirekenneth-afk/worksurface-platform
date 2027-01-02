FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node integrity-core.js dynamics-core.js axis-core.js regression-core.js ./
COPY --chown=node:node v2/server/ v2/server/
COPY --chown=node:node v2/web/ v2/web/
RUN mkdir -p /data && chown node:node /data
USER node
ENV WS_HOST=0.0.0.0 WS_PORT=8787 WS_DB=/data/worksurface.sqlite
VOLUME ["/data"]
EXPOSE 8787
CMD ["node","v2/server/start.cjs"]
