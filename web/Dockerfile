# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM node:26-trixie-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03 AS runtime
# Image chạy bằng user 101 (không phải root), nghe cổng 8080.
# Không dùng RUN ở stage này: RUN trên stage arm64 sẽ cần QEMU.
# Lúc khởi động, entrypoint của image thay biến môi trường (API_UPSTREAM) vào các file *.template
# trong /etc/nginx/templates rồi ghi kết quả vào /etc/nginx/conf.d. Biến của nginx như $uri giữ nguyên.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY nginx/headers.inc.template  /etc/nginx/templates/headers.inc.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
