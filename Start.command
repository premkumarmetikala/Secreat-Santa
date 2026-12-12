#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! node -e 'process.exit(+process.versions.node.split(".")[0]>=24?0:1)' 2>/dev/null; then
  echo "Install Node 24 or newer from https://nodejs.org/ and reopen this file."
  read -r -p "Press Return to close."
  exit 1
fi
node server.mjs &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for attempt in {1..40}; do
  kill -0 "$pid" 2>/dev/null || { echo "Could not start. Check whether another server is already running."; read -r -p "Press Return to close."; exit 1; }
  if curl -sf "http://localhost:${PORT:-3000}/config" >/dev/null; then
    open "http://localhost:${PORT:-3000}/"
    echo "Keep this window open while playing. Press Control+C to stop."
    break
  fi
  sleep .25
done
wait "$pid"
