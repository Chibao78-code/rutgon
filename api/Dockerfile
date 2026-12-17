# syntax=docker/dockerfile:1
# Stage build và prod-deps chạy trên kiến trúc của máy build ($BUILDPLATFORM).
# Kết quả là JavaScript chạy được trên mọi kiến trúc, nên build image arm64 không cần QEMU.
FROM --platform=$BUILDPLATFORM node:26-trixie-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM --platform=$BUILDPLATFORM node:26-trixie-slim@sha256:d1bc497dd8ceb2b022365a924f667bca16d1cfe64079911ede70f426a8346818 AS prod-deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
# --ignore-scripts: không chạy script cài đặt của package (giảm rủi ro chuỗi cung ứng).
# Có file .node (native module) thì dừng: file đó build cho kiến trúc máy build, không chạy trên kiến trúc khác.
RUN npm ci --omit=dev --ignore-scripts \
 && if [ -n "$(find node_modules -name '*.node' -print -quit)" ]; then \
      echo "Có native module: phải build stage này đúng kiến trúc đích" >&2; exit 1; \
    fi

FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:98f3e55809fbef854a14bbcfc7a83e70906ff818643b60ff1c997a1c9ff49ac9 AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
# package.json có "type": "module", Node.js cần nó để chạy dist/*.js dạng ESM.
COPY package.json ./
# APP_VERSION (git SHA) đặt sau các bước COPY: đổi SHA chỉ tạo lại lớp ENV, không mất cache phía trên.
ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION}
# Dùng UID dạng số. Image nền đã chạy bằng 65532, ghi lại cho rõ.
# Nếu ghi tên (USER nonroot), kubelet không kiểm được runAsNonRoot ở Task 7.
USER 65532:65532
EXPOSE 3000
# Image distroless đã có ENTRYPOINT là /nodejs/bin/node
CMD ["dist/server.js"]
