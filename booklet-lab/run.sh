#!/bin/sh
# Starts the lab. The Claude API key is read from the macOS Keychain, never from a file.
cd "$(dirname "$0")" || exit 1
TANFEETH_API_URL="${TANFEETH_API_URL:-http://localhost:3100/api}" \
TANFEETH_EMAIL="${TANFEETH_EMAIL:-admin@example.com}" TANFEETH_PASSWORD="${TANFEETH_PASSWORD:-secret}" \
ANTHROPIC_API_KEY="${ANTHROPIC_API_KEY:-$(security find-generic-password -a anthropic -s anthropic-api-key -w)}" \
exec uv run --no-dev python -m booklet_lab serve
