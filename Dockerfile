# =========================
# BUILD STAGE (Debian glibc — matches distroless for native addons like argon2)
# =========================
FROM node:24-bookworm-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .

RUN npm run build \
    && npm prune --omit=dev

# Pre-create upload directories so nonroot user can write files at runtime
RUN mkdir -p \
    uploads/organization-logos \
    uploads/organization-covers \
    uploads/organization-videos \
    uploads/organization-docs \
    uploads/organization-services \
    uploads/organization-categories \
    uploads/organization-products \
    uploads/organization-product-categories \
    uploads/organization-banners \
    uploads/profile-images \
    uploads/intro-videos \
    uploads/expert-documents \
    uploads/verification-documents \
    uploads/chat

# =========================
# DISTROLESS PRODUCTION
# =========================
FROM gcr.io/distroless/nodejs24-debian12

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Distroless already runs as nonroot (uid/gid 65532)
USER nonroot:nonroot

COPY --from=builder --chown=nonroot:nonroot /app/package.json ./package.json
COPY --from=builder --chown=nonroot:nonroot /app/node_modules ./node_modules
COPY --from=builder --chown=nonroot:nonroot /app/dist ./dist
COPY --from=builder --chown=nonroot:nonroot /app/drizzle ./drizzle
COPY --from=builder --chown=nonroot:nonroot /app/uploads ./uploads

EXPOSE 3000

CMD ["dist/main.js"]
