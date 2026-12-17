SHELL := bash
.DEFAULT_GOAL := help
.PHONY: help check-tools install lint typecheck test env db-up db-down migrate dev dev-api dev-web test-integration coverage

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
