#!/usr/bin/env bash
# Runs the checks shown in the README "Testing evidence" section against the running
# Compose stack and prints every command followed by its real output.
#
#   ./scripts/api-checks.sh | tee docs/evidence.txt
#
# Needs: docker compose stack running, curl, jq. Run from the repository root.
set -u
cd "$(dirname "$0")/.."

set -a; . ./.env; set +a
BASE="http://localhost:${WEB_PORT:-8080}"
JSON='Content-Type: application/json'

# Print a command, then run it
run() { printf '\n$ %s\n' "$1"; eval "$1"; echo; }
section() { printf '\n\n===== %s =====\n' "$1"; }

# Status line + JSON body of a response
show="| sed -n '1p;\$p'"

section "Seed (run twice: the second run inserts nothing)"
run "docker compose exec api node seed.js"
run "docker compose exec api node seed.js"

WEB_ID=$(curl -s "$BASE/api/courses" | jq -r '.[] | select(.code=="WEB309") | .id')
DB_ID=$(curl -s "$BASE/api/courses" | jq -r '.[] | select(.code=="DB201") | .id')

section "1. docker compose ps (only nginx publishes a port)"
run "docker compose ps --format 'table {{.Service}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'"

section "2. Error responses (one JSON shape)"
echo "# Malformed JSON in the request body"
run "curl -si -X POST $BASE/api/courses -H '$JSON' -d '{\"name\": \"Broken\", ' $show"
echo "# Malformed id"
run "curl -si $BASE/api/courses/not-an-id $show"
echo "# Unknown (well-formed) id"
run "curl -si $BASE/api/courses/000000000000000000000000 $show"
echo "# Validation failure (empty title, unknown status)"
run "curl -si -X POST $BASE/api/tasks -H '$JSON' -d '{\"title\": \"\", \"status\": \"later\", \"course\": \"$WEB_ID\"}' $show"
echo "# Validators also run on update"
run "curl -si -X PATCH $BASE/api/courses/$WEB_ID -H '$JSON' -d '{\"name\": \"W\"}' $show"
echo "# Duplicate course code (stored in upper case, so web309 == WEB309)"
run "curl -si -X POST $BASE/api/courses -H '$JSON' -d '{\"name\": \"Web Programming again\", \"code\": \"web309\"}' $show"
echo "# Deleting a course that still has tasks"
run "curl -si -X DELETE $BASE/api/courses/$WEB_ID $show"
echo "# Creating a task for a course that does not exist"
run "curl -si -X POST $BASE/api/tasks -H '$JSON' -d '{\"title\": \"Orphan\", \"course\": \"000000000000000000000000\"}' $show"
echo "# Unknown URL"
run "curl -si $BASE/api/nothing-here $show"
echo "# Fields the client may not set are ignored (id, createdAt)"
run "curl -si -X POST $BASE/api/courses -H '$JSON' -d '{\"name\": \"Operating Systems\", \"code\": \"os301\", \"id\": \"123\", \"createdAt\": \"2000-01-01\"}' $show"

section "3. Task listing"
echo "# Status filter"
run "curl -s '$BASE/api/tasks?status=done' | jq -c '{page, limit, total, items: [.items[] | {title, status, course: .course.code}]}'"
echo "# Course filter"
run "curl -s '$BASE/api/tasks?course=$DB_ID' | jq -c '{page, limit, total, items: [.items[] | {title, course}]}'"
echo "# Page two with limit=2 (newest first)"
run "curl -s '$BASE/api/tasks?page=2&limit=2' | jq ."
echo "# Invalid filter values"
run "curl -si '$BASE/api/tasks?status=finished' $show"
run "curl -si '$BASE/api/tasks?course=abc' $show"
run "curl -si '$BASE/api/tasks?limit=500' $show"

section "4. Persistence across docker compose down / up"
TASK_ID=$(curl -s -X POST "$BASE/api/tasks" -H "$JSON" -d "{\"title\": \"Persistence check\", \"course\": \"$DB_ID\", \"dueDate\": \"2026-12-31\"}" | jq -r .id)
run "curl -si $BASE/api/tasks/$TASK_ID $show"
run "docker compose down"
run "docker compose up -d"
run "until curl -sf $BASE/api/health > /dev/null; do sleep 1; done; echo API is back"
run "curl -si $BASE/api/tasks/$TASK_ID $show"

section "5. Client refresh on /courses/<id> in the Compose stack"
run "curl -si $BASE/courses/$WEB_ID | grep -E '^HTTP|^Content-Type|<div id=\"root\">|<script'"

section "6. Deliberate failure: API stopped, request through nginx"
run "docker compose stop api"
run "curl -si $BASE/api/tasks $show"
run "docker compose start api"
run "until curl -sf $BASE/api/health > /dev/null; do sleep 1; done; curl -si '$BASE/api/tasks?limit=1' | sed -n 1p"

section "7. MongoDB requires authentication"
echo "# Without credentials"
run "docker compose exec mongo mongosh --quiet --eval 'db.getSiblingDB(\"$MONGO_DB\").courses.countDocuments()'"
echo "# With the root user from .env"
printf '\n$ %s\n' 'docker compose exec mongo mongosh --quiet -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --eval '"'"'db.getSiblingDB("'"$MONGO_DB"'").courses.countDocuments()'"'"
docker compose exec mongo mongosh --quiet -u "$MONGO_ROOT_USER" -p "$MONGO_ROOT_PASSWORD" --authenticationDatabase admin --eval "db.getSiblingDB(\"$MONGO_DB\").courses.countDocuments()"
echo
