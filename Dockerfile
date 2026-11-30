# CONN3CTIVITY Discord bot — container image (L11)
#
# Build and run:
#   docker build -t conn3ctivity-bot .
#   docker run -d --name conn3ctivity-bot --restart unless-stopped \
#     --env-file .env -p 3001:3001 conn3ctivity-bot
#
# Required env (same .env as local runs):
#   DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, NEON_DATABASE_URL,
#   SUPABASE_URL, SUPABASE_SERVICE_KEY
# Optional: SYNC_INTERVAL_MS (default 60000), HEALTH_PORT (default 3001
# in this image; the bot only starts its /healthz endpoint when set).
#
# The container restarts on crash (restart policy) and Docker checks
# /healthz every 30 s, so a dead gateway process is noticed and restarted
# instead of silently leaving the Realtime mirrors stale.
FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY discord-bot.cjs ./

ENV HEALTH_PORT=3001
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3001/healthz || exit 1

CMD ["node", "discord-bot.cjs"]
