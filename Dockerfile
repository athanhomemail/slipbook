FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit
COPY frontend frontend
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/frontend/dist frontend/dist
COPY frontend/src/book.js frontend/src/shop.js frontend/src/
COPY backend backend
COPY package.json .
# Host checkouts can contain root-only files. Normalize just the runtime
# code inside the image, leaving it owned by root and read-only for node.
RUN chmod 755 /app /app/frontend && chmod -R a+rX,go-w backend frontend/src frontend/dist package.json
USER node
# Fail the build before replacing the live container if node cannot read the app.
RUN node --check backend/server.js && node --input-type=module -e "import {readFileSync} from 'node:fs'; for (const path of ['package.json','backend/server.js','frontend/dist/index.html']) readFileSync(path); await import('./backend/validate.js'); await import('./frontend/src/book.js'); await import('./frontend/src/shop.js')"
CMD ["node","backend/server.js"]
