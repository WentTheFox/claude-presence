# Optional combining server only; the hooks/plugin and daemon still run on each machine.
FROM docker.io/library/node:24-alpine
WORKDIR /app
COPY src/server.js ./
USER node
ENV PORT=8787
EXPOSE 8787
HEALTHCHECK CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1
CMD ["node", "server.js"]
