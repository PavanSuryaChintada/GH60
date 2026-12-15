.PHONY: install test api fixtures clean

install:
	pip install -r services/api/requirements.txt

test:
	python3 -m pytest packages/gh60_core/tests services/api/tests -q

api:
	python3 -m uvicorn services.api.main:app --reload --port 8000

fixtures:
	python3 tools/build_fixtures.py
	python3 tools/build_console_snapshot.py

clean:
	rm -f services/api/gh60.db services/api/gh60.db-wal services/api/gh60.db-shm
	find . -name __pycache__ -type d -exec rm -rf {} + 2>/dev/null || true
