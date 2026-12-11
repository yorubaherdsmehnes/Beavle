import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const CONTAINER_NAME = "beavle-pg16-phase2-verify";
const PORT = process.env.PGPORT || "54329";
const PG_USER = process.env.PGUSER || "postgres";
const PG_PASS = process.env.PGPASSWORD || "postgres";
const PG_DB = process.env.PGDATABASE || "postgres";
const PG_HOST = process.env.PGHOST || "127.0.0.1";

const args = process.argv.slice(2);
const modeIdx = args.indexOf("--mode");
const requestedMode = modeIdx !== -1 && args[modeIdx + 1] ? args[modeIdx + 1] : null;
const useLocalMode = requestedMode === "local" || (!requestedMode && Boolean(process.env.PGHOST));

function runCmd(cmd, cmdArgs, opts = {}) {
  const res = spawnSync(cmd, cmdArgs, {
    stdio: "pipe",
    encoding: "utf8",
    ...opts,
  });
  return {
    code: res.status ?? 1,
    stdout: res.stdout || "",
    stderr: res.stderr || "",
  };
}

function psqlFile(filePath, { continueOnError = false } = {}) {
  const sql = fs.readFileSync(filePath, "utf8");
  if (useLocalMode) {
    return spawnSync(
      "psql",
      [
        "-h",
        PG_HOST,
        "-p",
        PORT,
        "-U",
        PG_USER,
        "-d",
        PG_DB,
        "-v",
        continueOnError ? "ON_ERROR_STOP=0" : "ON_ERROR_STOP=1",
        "-f",
        "-",
      ],
      {
        input: sql,
        env: { ...process.env, PGPASSWORD: PG_PASS },
        stdio: ["pipe", "pipe", "pipe"],
        encoding: "utf8",
      }
    );
  }

  return spawnSync(
    "docker",
    [
      "exec",
      "-i",
      "-e",
      `PGPASSWORD=${PG_PASS}`,
      CONTAINER_NAME,
      "psql",
      "-v",
      continueOnError ? "ON_ERROR_STOP=0" : "ON_ERROR_STOP=1",
      "-U",
      PG_USER,
      "-d",
      PG_DB,
      "-f",
      "-",
    ],
    {
      input: sql,
      stdio: ["pipe", "pipe", "pipe"],
      encoding: "utf8",
    }
  );
}

function cleanupContainer() {
  if (!useLocalMode) {
    spawnSync("docker", ["rm", "-f", CONTAINER_NAME], { stdio: "ignore" });
  }
}

let failed = false;

try {
  if (useLocalMode) {
    console.log(`1. Using local Postgres at ${PG_HOST}:${PORT} (db=${PG_DB}, user=${PG_USER})...`);
    const ping = runCmd("pg_isready", ["-h", PG_HOST, "-p", PORT, "-U", PG_USER, "-d", PG_DB]);
    if (ping.code !== 0) {
      console.error("Local Postgres is not ready:", ping.stderr || ping.stdout);
      process.exit(1);
    }
  } else {
    cleanupContainer();
    console.log(`1. Starting throwaway postgres:16 container on port ${PORT}...`);
    const startRes = runCmd("docker", [
      "run",
      "-d",
      "--name",
      CONTAINER_NAME,
      "-e",
      `POSTGRES_PASSWORD=${PG_PASS}`,
      "-e",
      `POSTGRES_DB=${PG_DB}`,
      "-p",
      `${PORT}:5432`,
      "postgres:16",
    ]);
    if (startRes.code !== 0) {
      console.error("Failed to start postgres:16 container:", startRes.stderr || startRes.stdout);
      process.exit(1);
    }

    let ready = false;
    for (let i = 0; i < 30; i++) {
      const ping = runCmd("docker", [
        "exec",
        CONTAINER_NAME,
        "pg_isready",
        "-U",
        PG_USER,
        "-d",
        PG_DB,
      ]);
      if (ping.code === 0) {
        ready = true;
        break;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    }
    if (!ready) {
      console.error("Postgres 16 did not become ready in time.");
      failed = true;
    }
  }

  const repoRoot = process.cwd();
  const stubPath = path.join(repoRoot, "supabase", "local", "00_supabase_stub.sql");
  const migrationsDir = path.join(repoRoot, "supabase", "migrations");
  const migrations = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  console.log("2. Applying stub and all migrations (pass 1)...");
  let pass1Failures = 0;
  if (fs.existsSync(stubPath)) {
    const stubRun = psqlFile(stubPath);
    if (stubRun.status !== 0) {
      pass1Failures++;
      console.error("Stub error:", stubRun.stderr || stubRun.stdout);
    }
  } else {
    console.warn("Warning: supabase/local/00_supabase_stub.sql not found.");
  }

  for (const file of migrations) {
    const r = psqlFile(path.join(migrationsDir, file));
    if (r.status !== 0) {
      pass1Failures++;
      console.error(`Pass 1 failure in ${file}:`, r.stderr || r.stdout);
    }
  }
  console.log(`applied with ${pass1Failures} failure(s)`);
  if (pass1Failures > 0) failed = true;

  // Legacy EazyBuild migrations are run-once by design (unguarded CREATE POLICY etc.); migration tools never
  // re-run them. Only the new Beavle migrations (>= 20261101) are required to be safely re-runnable.
  console.log("3. Re-applying NEW Beavle migrations (>= 20261101) a second time (idempotency check)...");
  let pass2Failures = 0;
  for (const file of migrations.filter((f) => f >= "20261101")) {
    const r = psqlFile(path.join(migrationsDir, file));
    if (r.status !== 0) {
      pass2Failures++;
      console.error(`Idempotency failure in ${file}:`, (r.stderr || r.stdout).trim());
    }
  }
  console.log(`idempotency re-run finished with ${pass2Failures} failure(s)`);
  if (pass2Failures > 0) failed = true;

  console.log("4. Testing rollback scripts (up -> down -> up) on new Phase 2 migrations...");
  const rollbackDir = path.join(repoRoot, "supabase", "rollback");
  const newPhase2Files = [
    "20261101000004_seed_catalog.sql",
    "20261101000003_beavle_rls.sql",
    "20261101000002_user_active_access.sql",
    "20261101000001_missing_tables.sql",
    "20261101000000_beavle_catalog_and_subscriptions.sql",
  ];
  for (const upFile of newPhase2Files) {
    const downName = upFile.replace(/\.sql$/, ".down.sql");
    const downPath = path.join(rollbackDir, downName);
    if (fs.existsSync(downPath)) {
      const dr = psqlFile(downPath);
      if (dr.status !== 0) {
        console.error(`Rollback failed for ${downName}:`, dr.stderr || dr.stdout);
        failed = true;
      }
    }
  }
  for (const upFile of [...newPhase2Files].reverse()) {
    const upPath = path.join(migrationsDir, upFile);
    if (fs.existsSync(upPath)) {
      const ur = psqlFile(upPath);
      if (ur.status !== 0) {
        console.error(`Re-apply after rollback failed for ${upFile}:`, ur.stderr || ur.stdout);
        failed = true;
      }
    }
  }

  console.log("5. Running supabase/tests/rls_proof.sql and access_matrix.sql...");
  for (const testFile of ["supabase/tests/rls_proof.sql", "supabase/tests/access_matrix.sql"]) {
    const fullTestPath = path.join(repoRoot, testFile);
    if (fs.existsSync(fullTestPath)) {
      const tr = psqlFile(fullTestPath);
      const combined = `${tr.stdout || ""}\n${tr.stderr || ""}`;
      for (const line of combined.split(/\r?\n/)) {
        if (line.includes("PASS:") || line.includes("FAIL:") || line.includes("ERROR:")) {
          console.log(line);
        }
      }
      if (tr.status !== 0) {
        failed = true;
      }
    }
  }

  console.log("6. Running seed drift check, vitest seed test, and table-ownership lint...");
  try {
    execFileSync("npm", ["run", "db:seed:check"], { stdio: "inherit" });
  } catch {
    failed = true;
  }
  try {
    execFileSync("npx", ["vitest", "run", "packages/config/src/seed.test.ts"], { stdio: "inherit" });
  } catch {
    failed = true;
  }
  try {
    execFileSync("npm", ["run", "db:lint:ownership"], { stdio: "inherit" });
  } catch {
    failed = true;
  }
} finally {
  if (!useLocalMode) {
    console.log("7. Removing throwaway container...");
    cleanupContainer();
  }
}

if (failed) {
  process.exit(1);
}
console.log("Phase 2 verification script completed with exit 0.");
