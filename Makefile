.PHONY: setup data features train signals backtest export test lint dev build
setup:
	cd pipeline && uv sync
	npm install
data:
	cd pipeline && uv run python -m jaldi.ingest
features:
	cd pipeline && uv run python -m jaldi.features
train:
	cd pipeline && uv run python -m jaldi.models
signals:
	cd pipeline && uv run python -m jaldi.signals
backtest:
	cd pipeline && uv run python -m jaldi.backtest
export:
	cd pipeline && uv run python -m jaldi.export
test:
	cd pipeline && uv run pytest
	npm test --workspaces --if-present
lint:
	cd pipeline && uv run ruff check . && uv run mypy jaldi
	npm run lint --workspaces --if-present
	npm run typecheck --workspaces --if-present
dev:
	npm run dev -w app
build:
	npm run build -w app
