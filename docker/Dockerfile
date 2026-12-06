FROM node:22-alpine

RUN corepack enable

WORKDIR /app
COPY backend/package.json backend/pnpm-lock.yaml backend/pnpm-workspace.yaml ./backend/
WORKDIR /app/backend
RUN pnpm install --frozen-lockfile

WORKDIR /app
COPY backend ./backend
COPY data ./data
COPY frontend ./frontend

WORKDIR /app/frontend
RUN pnpm install --frozen-lockfile && pnpm build

ENV NODE_ENV=production
ENV KISANVAANI_DATA_DIR=/app/data
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=12 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["pnpm", "start", "--port", "3000"]
