# Convenience targets — wraps the long docker compose commands.

SHELL := /usr/bin/env bash

.PHONY: help up down logs build rebuild ps test test-backend test-frontend \
        fmt lint typecheck shell-backend shell-db wipe

help: ## Show this help.
	@awk 'BEGIN{FS=":.*##"; printf "Targets:\n"} /^[a-zA-Z_-]+:.*##/ {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

up: ## Build (if needed) and start the full stack.
	docker compose up --build -d

down: ## Stop the stack (preserves volumes).
	docker compose down

wipe: ## Stop and remove volumes (destroys all submissions).
	docker compose down -v

build: ## Build all images.
	docker compose build

rebuild: ## Build with --no-cache.
	docker compose build --no-cache

logs: ## Tail logs from all services.
	docker compose logs -f --tail=100

ps: ## Show service status.
	docker compose ps

test: test-backend test-frontend ## Run the full test suite.

test-backend: ## Run backend pytest suite inside the backend image.
	docker compose run --rm --no-deps -e ENVIRONMENT=test backend pytest -ra

test-frontend: ## Run frontend vitest suite (requires local node).
	cd frontend && npm test --silent

fmt: ## Format Python (ruff/black) and frontend (prettier).
	cd backend && python -m ruff check --fix . || true
	cd backend && python -m black . || true
	cd frontend && npm run format --silent || true

lint: ## Lint backend (ruff) and frontend (eslint).
	cd backend && python -m ruff check .
	cd frontend && npm run lint --silent

typecheck: ## Type-check backend (mypy) and frontend (tsc).
	cd backend && python -m mypy app || true
	cd frontend && npm run typecheck --silent

shell-backend: ## Open a shell in the backend container.
	docker compose exec backend bash

shell-db: ## psql into the running database.
	docker compose exec db psql -U cew -d cew
