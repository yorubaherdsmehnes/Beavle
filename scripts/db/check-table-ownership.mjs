import fs from "node:fs";
import path from "node:path";

const MODULE_PREFIXES = ["idraw_", "estimos_", "loc8d_", "waves_", "siteos_", "orbitos_"];

const SHARED_ALLOWLIST = new Set([
  "profiles",
  "suites",
  "modules",
  "suite_modules",
  "subscriptions",
  "checkout_attempts", // written only by the account app (service role)
]);

const EXISTING_PUBLIC_TABLES_ALLOWLIST = new Set([
  ...SHARED_ALLOWLIST,
  "contact_requests",
  "onboarding_intake",
  "usage_events",
  "entitlements",
  "rate_limit_hits",
  "feedback",
  "app_ratings",
  "user_devices",
  "fx_rates",
  "tier_pricing",
  "ad_placement_pricing",
  "advertisers",
  "ad_creatives",
  "ad_purchases",
  "ad_impressions",
  "advertiser_inquiries",
  "admin_action_log",
  "marketers",
  "referrals",
  "commissions",
  "marketer_invite_requests",
  "marketer_invites",
  "referral_clicks",
  "marketer_tiers",
  "marketer_student_credits",
  "marketer_referred_plays",
  "student_verifications",
  "plan_layouts",
  "plan_reach",
  "dre_shares",
  "homes_shares",
  "engine_current_state",
  "engine_saved_sessions",
  "engine_run_history",
  "engine_data_exports",
  "export_feedback_ratings",
  "export_usage",
  "game_careers",
  "game_economy",
  "cp_ledger",
  "daily_tasks",
  "career_snapshots",
  "career_cycle_log",
  "career_logs",
  "career_best",
  "challenges",
  "challenge_attempts",
  "challenge_moves",
  "challenge_credits",
  "dev_stat_bumps",
]);

// Table -> owner module ("shared" or module key). Matches docs/DB_NAMING.md.
const TABLE_OWNER_MAP = {
  profiles: "shared",
  suites: "shared",
  modules: "shared",
  suite_modules: "shared",
  subscriptions: "shared",
  contact_requests: "shared",
  onboarding_intake: "shared",
  usage_events: "shared",
  entitlements: "shared",
  rate_limit_hits: "shared",
  feedback: "shared",
  app_ratings: "shared",
  user_devices: "shared",
  fx_rates: "shared",
  tier_pricing: "shared",
  ad_placement_pricing: "shared",
  advertisers: "shared",
  ad_creatives: "shared",
  ad_purchases: "shared",
  ad_impressions: "shared",
  advertiser_inquiries: "shared",
  admin_action_log: "shared",
  marketers: "shared",
  referrals: "shared",
  commissions: "shared",
  marketer_invite_requests: "shared",
  marketer_invites: "shared",
  referral_clicks: "shared",
  marketer_tiers: "shared",
  marketer_student_credits: "shared",
  marketer_referred_plays: "shared",
  student_verifications: "shared",
  engine_current_state: "shared",
  engine_saved_sessions: "shared",
  engine_run_history: "shared",
  engine_data_exports: "shared",
  export_feedback_ratings: "shared",
  export_usage: "shared",
  plan_layouts: "idraw",
  plan_reach: "idraw",
  dre_shares: "loc8d",
  homes_shares: "loc8d",
  game_careers: "waves",
  game_economy: "waves",
  cp_ledger: "waves",
  daily_tasks: "waves",
  career_snapshots: "waves",
  career_cycle_log: "waves",
  career_logs: "waves",
  career_best: "waves",
  challenges: "waves",
  challenge_attempts: "waves",
  challenge_moves: "waves",
  challenge_credits: "waves",
  dev_stat_bumps: "waves",
};

const PHASE2_NEW_MIGRATIONS = new Set([
  "20261101000000_beavle_catalog_and_subscriptions.sql",
  "20261101000001_missing_tables.sql",
  "20261101000002_user_active_access.sql",
  "20261101000003_beavle_rls.sql",
  "20261101000004_seed_catalog.sql",
]);

function hasValidPrefixOrAllowlist(tableName, isNewMigration) {
  const clean = tableName.replace(/^public\./i, "").toLowerCase();
  if (MODULE_PREFIXES.some((p) => clean.startsWith(p))) {
    return true;
  }
  if (isNewMigration) {
    return EXISTING_PUBLIC_TABLES_ALLOWLIST.has(clean);
  }
  return true;
}

function resolveTableOwner(tbl) {
  const clean = tbl.replace(/^public\./i, "").toLowerCase();
  if (TABLE_OWNER_MAP[clean]) return TABLE_OWNER_MAP[clean];
  const matchedPrefix = MODULE_PREFIXES.find((p) => clean.startsWith(p));
  if (matchedPrefix) return matchedPrefix.slice(0, -1);
  return "shared";
}

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const repoRoot = process.cwd();
const migrationsDir = path.join(repoRoot, "supabase", "migrations");
let hasHardError = false;

if (fs.existsSync(migrationsDir)) {
  const migrationFiles = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of migrationFiles) {
    const isNew = PHASE2_NEW_MIGRATIONS.has(file) || file >= "20261101000000_";
    if (!isNew) continue;

    const content = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    const createRegex = /create\s+(?:unlogged\s+|temp\s+|temporary\s+)?table\s+(?:if\s+not\s+exists\s+)?([a-zA-Z0-9_."]+)/gi;
    let match;
    while ((match = createRegex.exec(content)) !== null) {
      const rawName = match[1].replace(/"/g, "");
      if (!hasValidPrefixOrAllowlist(rawName, true)) {
        console.error(
          `[ERROR] New migration ${file} creates unprefixed table "${rawName}" outside allowlist.`
        );
        hasHardError = true;
      }
    }
  }
}

// Warn-only scan for app code reading tables owned by another module (using TABLE_OWNER_MAP).
const codeDirs = [path.join(repoRoot, "apps"), path.join(repoRoot, "src"), path.join(repoRoot, "packages")];
const codeFiles = codeDirs.flatMap((d) => walkFiles(d, [".ts", ".tsx", ".js", ".jsx", ".mjs"]));

for (const filePath of codeFiles) {
  const norm = filePath.replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");
  const fromRegex = /\.from\(\s*["'`]([a-z0-9_]+)["'`]\s*\)/g;
  let m;
  while ((m = fromRegex.exec(content)) !== null) {
    const tbl = m[1];
    const owner = resolveTableOwner(tbl);
    if (owner !== "shared") {
      if (!norm.includes(`/${owner}/`) && !norm.includes(`-${owner}/`)) {
        console.warn(
          `[WARN] Cross-module table read in ${path.relative(repoRoot, filePath)} references "${tbl}" (owner: ${owner}).`
        );
      }
    }
  }
}

if (hasHardError) {
  process.exit(1);
}

console.log("Table ownership lint passed (new migrations enforced; cross-module app reads warned).");
