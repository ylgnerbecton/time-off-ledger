.DEFAULT_GOAL := help
.PHONY: help install backend-install frontend-install backend-dev frontend-dev seed test test-cov lint build up down logs

help:
	@echo "Time-Off Ledger - available commands:"
	@echo "  make install          Install backend and frontend dependencies"
	@echo "  make backend-dev      Run the backend with autoreload (:3000, Swagger at /docs)"
	@echo "  make frontend-dev     Run the frontend dev server (:5173)"
	@echo "  make seed             Seed mock HCM balances and mirror local balances"
	@echo "  make test             Run the backend test suite"
	@echo "  make test-cov         Run the backend test suite with coverage"
	@echo "  make lint             Lint backend and frontend"
	@echo "  make build            Build backend and frontend"
	@echo "  make up               Start the stack via Docker Compose (build + detached)"
	@echo "  make down             Stop the Docker Compose stack"
	@echo "  make logs             Tail Docker Compose logs"

install: backend-install frontend-install

backend-install:
	cd backend && npm install

frontend-install:
	cd frontend && npm install

backend-dev:
	cd backend && npm run start:dev

frontend-dev:
	cd frontend && npm run dev

seed:
	cd backend && npm run seed

test:
	cd backend && npm test

test-cov:
	cd backend && npm run test:cov

lint:
	cd backend && npm run lint
	cd frontend && npm run lint

build:
	cd backend && npm run build
	cd frontend && npm run build

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f
