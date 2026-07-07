#!/bin/sh
set -e

# Run database migrations before starting the app.
# This creates the tables (users, categories, settings, transactions)
# on the production database if they don't exist yet.
#
# The database may not accept connections the instant this container starts
# (docker-compose has no healthcheck wait; a hosted DB can briefly be
# unreachable on cold start), so retry a few times instead of crashing on the
# first failed connection.
echo "Running database migrations..."
attempt=1
max_attempts=10
until alembic upgrade head; do
  if [ "$attempt" -ge "$max_attempts" ]; then
    echo "Migrations failed after ${max_attempts} attempts, giving up."
    exit 1
  fi
  echo "Database not ready (attempt ${attempt}/${max_attempts}), retrying in 3s..."
  attempt=$((attempt + 1))
  sleep 3
done

echo "Starting server on port ${PORT:-8000}..."
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
