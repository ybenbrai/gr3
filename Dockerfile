# Self-hosting: runs the Cloudflare Worker locally, so that playing together works without Cloudflare.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm install -g wrangler@4
WORKDIR /app
COPY . .
ENV WRANGLER_SEND_METRICS=false CI=true
EXPOSE 8787
CMD ["wrangler", "dev", "--local", "--ip", "0.0.0.0", "--port", "8787", "--show-interactive-dev-session=false"]
