# Multi-stage build for production-ready Offroad Tire & Gear Ratio Engineering Tool

# Stage 1: Build the application
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Support button link (optional): docker build --build-arg SUPPORT_URL=https://...
ARG SUPPORT_URL=""
ENV SUPPORT_URL=$SUPPORT_URL

# nginx serves the app from the site root, not the /tires/ path used on GitHub Pages
ENV VITE_BASE=/

# Build the application
RUN npm run build

# Stage 2: Serve with nginx
FROM nginx:alpine

# Copy custom nginx config
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose port 80
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]
