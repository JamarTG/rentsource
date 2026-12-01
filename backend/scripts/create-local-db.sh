#!/usr/bin/env bash
# Creates the local development and test databases plus the app's MySQL user,
# using the credentials in backend/.env. Prompts for your MySQL root password.
#
#   bash backend/scripts/create-local-db.sh
set -euo pipefail

ENV_FILE="$(dirname "$0")/../.env"
[ -f "$ENV_FILE" ] || { echo "backend/.env not found. Copy backend/.env.example first." >&2; exit 1; }

read_var() { grep -E "^$1=" "$ENV_FILE" | head -1 | cut -d= -f2-; }

parse() { # mysql://user:pass@host:port/db -> prints "user pass host db"
  node -e 'const u=new URL(process.argv[1]);console.log(decodeURIComponent(u.username),decodeURIComponent(u.password),u.hostname,u.pathname.slice(1))' "$1"
}

read -r DB_USER DB_PASS DB_HOST DB_NAME <<<"$(parse "$(read_var DATABASE_URL)")"
read -r _ _ _ TEST_DB_NAME <<<"$(parse "$(read_var TEST_DATABASE_URL)")"

echo "Creating databases '$DB_NAME' and '$TEST_DB_NAME' and user '$DB_USER'@'$DB_HOST'..."
mysql -u root -p <<SQL
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS \`$TEST_DB_NAME\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
CREATE USER IF NOT EXISTS '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'localhost' IDENTIFIED BY '$DB_PASS';
ALTER USER '$DB_USER'@'127.0.0.1' IDENTIFIED BY '$DB_PASS';
GRANT ALL PRIVILEGES ON \`$DB_NAME\`.* TO '$DB_USER'@'localhost', '$DB_USER'@'127.0.0.1';
GRANT ALL PRIVILEGES ON \`$TEST_DB_NAME\`.* TO '$DB_USER'@'localhost', '$DB_USER'@'127.0.0.1';
SQL
echo "Done. Next: npm run db:migrate && npm run db:seed"
