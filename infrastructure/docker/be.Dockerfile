FROM node:24.22.3-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY fe/package.json fe/package.json
COPY be/package.json be/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/validators/package.json packages/validators/package.json
RUN npm ci --ignore-scripts
COPY . .
RUN npm run db:generate && npm run build:packages && npm run build --workspace=@tourpay/be
EXPOSE 3001
CMD ["sh", "-c", "npm run db:migrate && npm run start --workspace=@tourpay/be"]
