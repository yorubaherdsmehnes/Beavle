#!/usr/bin/env bash
# Run from the REPO ROOT (the folder that contains apps/estimos_1), after unzipping estimos_1.zip over apps/estimos_1.
# Removes the proprietary files that now live only in the API. Safe to run twice. Use --dry-run to preview.
set -u
APP="${ESTIMOS_DIR:-apps/estimos}"   # override: ESTIMOS_DIR=app/estimos ./delete-estimos-proprietary.sh
DRY=0; [ "${1:-}" = "--dry-run" ] && DRY=1

[ -d "$APP" ] || { echo "Run this from the repo root: $APP not found."; exit 1; }
[ -f "$APP/src/app/api/engine/[...path]/route.ts" ] || { echo "Unzip estimos_1.zip over $APP first (the API proxy route is missing), otherwise the app would break."; exit 1; }

TARGETS=(
  "$APP/src/domains/estimos/engine"
  "$APP/src/domains/estimos/templates.ts"
  "$APP/src/config/constants/begin.json"
  "$APP/scripts/blender"
)
inside_git=0; git rev-parse --is-inside-work-tree >/dev/null 2>&1 && inside_git=1

for t in "${TARGETS[@]}"; do
  if [ -e "$t" ]; then
    echo "delete: $t"
    if [ $DRY -eq 0 ]; then
      if [ $inside_git -eq 1 ] && git ls-files --error-unmatch "$t" >/dev/null 2>&1 || [ $inside_git -eq 1 ] && [ -n "$(git ls-files "$t")" ]; then git rm -r -q -f "$t"; fi
      rm -rf "$t"
    fi
  fi
done
# remove now-empty folders
for d in "$APP/src/config/constants" "$APP/scripts"; do
  [ -d "$d" ] && [ -z "$(ls -A "$d")" ] && { echo "delete empty: $d"; [ $DRY -eq 0 ] && rmdir "$d"; }
done

echo "--- verifying nothing still points at the deleted files"
LEFT=$(grep -rnE "begin\.json|estimos/engine|estimos/templates|boqEngine|estimateCost" "$APP/src" "$APP/README.md" 2>/dev/null | grep -v __tests__)
if [ -n "$LEFT" ]; then echo "STILL REFERENCED (unzip the full estimos_1.zip over the app first):"; echo "$LEFT"; exit 2; fi
echo "clean. Next: cd $APP && npm install && npm test && npm run typecheck && npm run build"
