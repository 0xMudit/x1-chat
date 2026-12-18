# syntax=docker/dockerfile:1

# 1. Install dependencies (with build tools for native modules)
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

# 2. Download the model files from Google Drive (beta build)
FROM python:3.12-slim AS model
WORKDIR /model
RUN pip install --no-cache-dir gdown
RUN gdown --folder "https://drive.google.com/drive/folders/15YDV00XLBETqBwW-MrlwOVAxm1ckbFvO?usp=drive_link" \
  && (mv /model/*/* /model/ 2>/dev/null || true) \
  && find /model -mindepth 1 -type d -empty -delete
# Verify the downloaded files are complete and unmodified.
RUN printf '%s  %s\n' \
    'B1EEF814337586E85F496EB53E86DDC2B151EE6A83249E95A66EFB9585C70F42' 'Qwen3.5-0.8B-Heretic-Uncensored.Q4_K_M.gguf' \
    'BA56BF5580A809A43DF5B1C01D641ED393FD3060754DEB4083CAC13D825CEE20' 'Qwen3.5-0.8B-Heretic-Uncensored.mmproj-Q8_0.gguf' \
    | sha256sum -c -

# 3. Build the Next.js app
FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 4. Run the standalone server
FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Next tracing copies only the JS of better-sqlite3; add the native prebuilds
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/better-sqlite3 ./node_modules/better-sqlite3
# Bundle the model files downloaded from Google Drive
COPY --from=model --chown=nextjs:nodejs /model /app/model
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data /app/model

VOLUME ["/app/data"]
USER nextjs
EXPOSE 3000

CMD ["node", "server.js"]
