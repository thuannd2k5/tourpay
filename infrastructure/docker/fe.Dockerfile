FROM node:24.22.3-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY fe/package.json fe/package.json
COPY be/package.json be/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
COPY packages/validators/package.json packages/validators/package.json
RUN npm ci --ignore-scripts
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=
ENV NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=$NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
ARG TOURPAY_API_INTERNAL_URL=http://be:3001
ENV TOURPAY_API_INTERNAL_URL=$TOURPAY_API_INTERNAL_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build:packages && npm run build --workspace=@tourpay/fe
EXPOSE 3000
CMD ["npm", "run", "start", "--workspace=@tourpay/fe"]
