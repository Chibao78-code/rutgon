SHELL := bash
.DEFAULT_GOAL := help
.PHONY: help check-tools install lint typecheck test env db-up db-down migrate dev dev-api dev-web test-integration coverage \
	build up down logs smoke lint-docker test-image

# Git SHA của commit hiện tại, đóng vào image api (APP_VERSION) để biết bản nào đang chạy.
APP_VERSION ?= $(shell git rev-parse HEAD 2>/dev/null || echo local)
export APP_VERSION

HADOLINT := hadolint/hadolint:v2.16.1@sha256:e34c5043282e5d76212d5aff8e0cf002fb9348d6ccf19bd487b4a4675a16ff6d

help: ## Liệt kê các lệnh
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-18s %s\n", $$1, $$2}'

check-tools: ## Kiểm tra công cụ đã cài đủ
	@bash scripts/check-tools.sh

install: ## Cài dependency của api và web đúng theo lockfile (npm ci)
	npm --prefix api ci
	npm --prefix web ci

lint: ## ESLint cho api và web
	npm --prefix api run lint
	npm --prefix web run lint

typecheck: ## Kiểm tra kiểu TypeScript cho api và web
	npm --prefix api run typecheck
	npm --prefix web run typecheck

test: ## Unit test cho api và web
	npm --prefix api run test
	npm --prefix web run test

env: ## Tạo file môi trường từ file mẫu nếu chưa có
	@test -f .env.compose || cp .env.compose.example .env.compose
	@test -f api/.env || cp api/.env.example api/.env

db-up: env ## Chạy PostgreSQL bằng compose và chờ healthy
	docker compose up -d --wait postgres

db-down: ## Dừng PostgreSQL (giữ dữ liệu trong volume)
	docker compose stop postgres

migrate: db-up ## Chạy migration vào database dev
	npm --prefix api run migrate

dev: migrate ## Chạy api và web ở chế độ dev
	$(MAKE) -j2 dev-api dev-web

dev-api:
	npm --prefix api run dev

dev-web:
	npm --prefix web run dev

test-integration: ## Integration test với PostgreSQL thật (cần Docker)
	npm --prefix api run test:integration

coverage: ## Unit test kèm báo cáo coverage
	npm --prefix api run coverage

build: env ## Build image api và web
	docker compose build

up: env ## Chạy postgres, migrate, api, web bằng compose và chờ healthy
	docker compose up -d --build --wait

down: ## Dừng compose (giữ volume dữ liệu)
	docker compose down

logs: ## Xem log
	docker compose logs -f

smoke: ## Smoke test vào hệ compose đang chạy
	docker compose exec -T -e BASE_URL=http://web:8080 -e API_URL=http://localhost:3000 \
	  api /nodejs/bin/node dist/smoke/run.js

lint-docker: ## Hadolint cho 2 Dockerfile
	docker run --rm -i $(HADOLINT) < api/Dockerfile
	docker run --rm -i $(HADOLINT) < web/Dockerfile

test-image: ## Kiểm tra cấu trúc 2 image (chạy sau make build)
	container-structure-test test --image rutgon-api:local --config api/container-structure-test.yaml
	container-structure-test test --image rutgon-web:local --config web/container-structure-test.yaml
