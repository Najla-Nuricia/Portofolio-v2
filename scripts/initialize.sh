#!/usr/bin/env bash
set -euo pipefail
origin=${1:?Expected the site origin}
origin=${origin%/}
endpoint=$origin/api/import

body=$(mktemp)
headers=$(mktemp)
trap 'rm -f "$body" "$headers"' EXIT

# Keep EmDash's first-request schema migrations outside the content query budget.
curl -sS -X POST "$endpoint" -o /dev/null || true

batches=0
retries=0
status=0
while (( batches < 30 )); do
  status=$(curl -sS -o "$body" -w '%{http_code}' -X POST "$endpoint" \
    -H "Authorization: Bearer ${PORTFOLIO_IMPORT_KEY:?}")
  case $status in
    204)
      echo "Portfolio import complete"
      break
      ;;
    202)
      batches=$((batches + 1))
      retries=0
      echo "Imported batch $batches: $(cat "$body")"
      ;;
    404|5??)
      retries=$((retries + 1))
      echo "Waiting for Worker (HTTP $status, retry $retries/8)"
      if [[ -s "$body" ]]; then
        head -c 500 "$body"
        echo
      fi
      (( retries < 8 )) || { echo "Import failed after $retries retries (HTTP $status)" >&2; exit 1; }
      sleep 3
      ;;
    *)
      echo "Import failed (HTTP $status)" >&2
      cat "$body" >&2
      exit 1
      ;;
  esac
done
[[ $status == 204 ]] || { echo "Portfolio import incomplete (last HTTP $status)" >&2; exit 1; }

# Purge any stale edge cache left from prior deployments when Cloudflare credentials allow it.
if [[ -n "${CLOUDFLARE_API_TOKEN:-}" && "$origin" == https://* ]]; then
  host=${origin#https://}
  host=${host%%/*}
  zone_id=""
  candidate=$host
  while [[ "$candidate" == *.* ]]; do
    zone_id=$(curl -fsS \
      -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
      "https://api.cloudflare.com/client/v4/zones?name=$candidate&status=active" \
      | node -e 'const d = JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.result?.[0]?.id ?? "")' 2>/dev/null || true)
    [[ -n "$zone_id" ]] && break
    candidate=${candidate#*.}
  done
  if [[ -n "$zone_id" ]]; then
    purge_payload=$(node -e '
      const fs = require("fs");
      const origin = process.argv[1];
      const seed = JSON.parse(fs.readFileSync("seed/seed.json", "utf8"));
      const urls = [`${origin}/`, ...seed.content.projects.map((p) => `${origin}/project/${p.slug}`)];
      console.log(JSON.stringify({ files: urls }));
    ' "$origin")
    purge_status=$(curl -sS -o "$body" -w '%{http_code}' -X POST \
      -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
      -H "Content-Type: application/json" \
      --data "$purge_payload" \
      "https://api.cloudflare.com/client/v4/zones/$zone_id/purge_cache" || echo "000")
    if [[ "$purge_status" == "200" ]]; then
      echo "Purged Cloudflare edge cache for $origin"
    else
      echo "Skipped Cloudflare edge cache purge (HTTP $purge_status)"
    fi
  fi
fi

page=$(curl -fsS -D "$headers" "$origin/")
grep -iq '^cache-control:.*no-store' "$headers" || { echo "Homepage missing Cache-Control: no-store" >&2; cat "$headers" >&2; exit 1; }
stylesheet=$(grep -oE '/_astro/[A-Za-z0-9_.-]+\.css' <<< "$page" | head -1)
[[ -n "$stylesheet" ]] || { echo "Homepage missing Astro stylesheet link" >&2; exit 1; }
curl -fsS "$origin$stylesheet" -o /dev/null

project_path=$(grep -oE '/project/[A-Za-z0-9_-]+' <<< "$page" | head -1 || true)
if [[ -n "$project_path" ]]; then
  curl -fsS -D "$headers" "$origin$project_path" -o /dev/null
  grep -iq '^cache-control:.*no-store' "$headers" || { echo "Project page missing Cache-Control: no-store" >&2; cat "$headers" >&2; exit 1; }
  echo "Verified live homepage, stylesheet ($stylesheet), and $project_path"
else
  echo "Verified live homepage and stylesheet ($stylesheet)"
fi
