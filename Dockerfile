FROM node:22.20.0-alpine AS builder

ARG VITE_BRIDGE_URL
ENV VITE_BRIDGE_URL=$VITE_BRIDGE_URL

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm install
COPY . ./
RUN npm run build

FROM nginx:1.29.2-alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]