Extract this zip at the beavle repo root (it only adds files under scripts/fix/). Then:

1. Repair the broken app package.json files and stray lockfiles:
     node scripts/fix/fix-workspaces.mjs --dry-run     (preview)
     node scripts/fix/fix-workspaces.mjs               (apply; originals kept as package.json.bak)
   If it warns that apps/account lost its dependencies, run:  git checkout HEAD -- apps/account/package.json
   then run the script again (it will skip a file that is already correct).
2. npm install            (from the repo root)
3. npx turbo run dev --filter=@beavle/account     (one app while debugging)

EstimOS (after copying estimos_1.zip's contents into apps/estimos):
     bash scripts/fix/delete-estimos-proprietary.sh            (PowerShell: .\scripts\fix\delete-estimos-proprietary.ps1)
   Then run the first script again so EstimOS gets the name @beavle/estimos and port 3005. Both scripts have a dry-run flag.
