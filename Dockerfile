# Stage 1: export the web build
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY frontend/packages/design-tokens/package.json frontend/packages/design-tokens/
# The lockfile was made on macOS and lists only the darwin native CSS binaries (npm bug).
# Add the Linux ones here, at the lockfile's versions, in a side folder so the locked tree is untouched.
ARG TARGETARCH
RUN npm ci -w frontend --include-workspace-root=false \
 && ARCH=$([ "$TARGETARCH" = "amd64" ] && echo x64 || echo arm64) \
 && mkdir /tmp/native && cd /tmp/native && npm init -y >/dev/null \
 && npm install --no-save --no-audit --no-fund \
      lightningcss-linux-$ARCH-gnu@1.30.1 \
      @tailwindcss/oxide-linux-$ARCH-gnu@4.1.12 \
 && cp -r node_modules/lightningcss-linux-$ARCH-gnu /app/node_modules/ \
 && mkdir -p /app/node_modules/@tailwindcss \
 && cp -r node_modules/@tailwindcss/oxide-linux-$ARCH-gnu /app/node_modules/@tailwindcss/ \
 && rm -rf /tmp/native
COPY frontend/ frontend/
ARG EXPO_PUBLIC_API_URL
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL
# Plan 73: the two AI assistant switches, off unless the build passes "1".
ARG EXPO_PUBLIC_AI_ASSISTANT=0
ARG EXPO_PUBLIC_PATIENT_AI=0
ENV EXPO_PUBLIC_AI_ASSISTANT=$EXPO_PUBLIC_AI_ASSISTANT
ENV EXPO_PUBLIC_PATIENT_AI=$EXPO_PUBLIC_PATIENT_AI
WORKDIR /app/frontend
RUN npx expo export --platform web

# Stage 2: serve it
FROM node:26-slim
ENV NODE_ENV=production PORT=8081
# Plan 73: the server render bundle reads the AI switches at run time, so give it the same values as the client build.
ARG EXPO_PUBLIC_AI_ASSISTANT=0
ARG EXPO_PUBLIC_PATIENT_AI=0
ENV EXPO_PUBLIC_AI_ASSISTANT=$EXPO_PUBLIC_AI_ASSISTANT
ENV EXPO_PUBLIC_PATIENT_AI=$EXPO_PUBLIC_PATIENT_AI
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY frontend/packages/design-tokens/package.json frontend/packages/design-tokens/
RUN npm ci -w frontend --include-workspace-root=false --omit=dev && npm cache clean --force
COPY --from=build /app/frontend/dist frontend/dist
COPY frontend/server.js frontend/
WORKDIR /app/frontend
USER node
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD node -e "fetch('http://localhost:8081/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]