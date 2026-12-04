#!/usr/bin/env bash
# Run the live site from your computer with one command. See OPERATIONS.md.
#
#   ./deploy/site.sh status     is the site up? what's running?
#   ./deploy/site.sh settings   send your settings file to the server and apply it
#   ./deploy/site.sh update     put the latest code from the main branch live (10-20 min)
#   ./deploy/site.sh logs       the last 100 lines of the site's log (add: email, errors)
#   ./deploy/site.sh restart    restart the site (a few seconds of downtime)
#   ./deploy/site.sh login      open a terminal on the server
set -euo pipefail

SERVER="${RENTSOURCE_SERVER:-ubuntu@132.145.149.150}"
KEY="${RENTSOURCE_KEY:-$HOME/.ssh/rentsource_server}"
SETTINGS="${RENTSOURCE_SETTINGS:-$HOME/rentsource-secrets/env.production}"
SITE="https://rentsourceja.com"
COMPOSE="docker compose -f docker-compose.prod.yml --env-file .env.production"

remote() { ssh -i "$KEY" "$SERVER" "cd ~/rentsource && $1"; }

case "${1:-}" in
  status)
    echo "Website: $(curl -s -o /dev/null -w '%{http_code}' "$SITE/") (200 = working)"
    echo "API:     $(curl -s "$SITE/api/health" || echo 'not answering')"
    remote "$COMPOSE ps --format 'table {{.Service}}\t{{.Status}}'; echo; df -h / | tail -1 | awk '{print \"Disk used: \" \$5 \" of \" \$2}'"
    ;;
  settings)
    [ -f "$SETTINGS" ] || { echo "No settings file at $SETTINGS"; exit 1; }
    scp -q -i "$KEY" "$SETTINGS" "$SERVER:rentsource/.env.production"
    remote "chmod 600 .env.production && $COMPOSE up -d"
    echo "Settings applied."
    ;;
  update)
    root="$(git rev-parse --show-toplevel)"
    if [ -n "$(git -C "$root" status --porcelain)" ]; then
      echo "Note: you have unsaved (uncommitted) changes. Only what's committed on main goes live."
    fi
    echo "Putting main ($(git -C "$root" log -1 --format='%h %s' main)) live..."
    git -C "$root" archive --format=tar main | ssh -i "$KEY" "$SERVER" '
      set -e
      rm -rf ~/rentsource.new && mkdir ~/rentsource.new && tar -x -C ~/rentsource.new
      cp -a ~/rentsource/.env.production ~/rentsource.new/
      rm -rf ~/rentsource.old && mv ~/rentsource ~/rentsource.old && mv ~/rentsource.new ~/rentsource'
    remote "$COMPOSE up -d --build"
    echo "Done. Check it with: ./deploy/site.sh status"
    ;;
  logs)
    case "${2:-}" in
      email)  remote "$COMPOSE logs api --tail 2000 | grep -i -E 'mail|smtp' | tail -40" ;;
      errors) remote "$COMPOSE logs api --tail 2000 | grep -E '\"level\":(50|60)' | tail -40" ;;
      *)      remote "$COMPOSE logs --tail 100" ;;
    esac
    ;;
  restart)
    remote "$COMPOSE restart"
    echo "Restarted."
    ;;
  login)
    ssh -i "$KEY" "$SERVER"
    ;;
  *)
    sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
