# ============================================================
# PDFWorld Worker - Production Docker Build
# ============================================================

# Stage 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build application
RUN npm run build

# Stage 2: Production
FROM node:20-alpine AS production

# Install LibreOffice and dependencies
RUN apk add --no-cache \
    tini \
    curl \
    libreoffice \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    fonts-liberation \
    fonts-dejavu-core \
    fonts-noto-cjk

# Create non-root user
RUN addgroup -g 1001 -S pdfworld && \
    adduser -S pdfworld -u 1001

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production && \
    npm cache clean --force

# Copy built application
COPY --from=builder /app/dist ./dist

# Create temp directory
RUN mkdir -p /tmp/pdfworld-worker && \
    chown -R pdfworld:pdfworld /tmp/pdfworld-worker

# Set ownership
RUN chown -R pdfworld:pdfworld /app

# Switch to non-root user
USER pdfworld

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD pgrep -f "node dist/worker/index.js" || exit 1

# Use tini as init system
ENTRYPOINT ["/sbin/tini", "--"]

# Start worker
CMD ["node", "dist/worker/index.js"]
