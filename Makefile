SHELL := bash
.DEFAULT_GOAL := help
.PHONY: help check-tools install lint typecheck test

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
