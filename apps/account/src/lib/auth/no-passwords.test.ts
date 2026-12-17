import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Beavle sign-in is passwordless. This fails if password-based Supabase auth calls creep back in.
const FORBIDDEN = [
  "signInWithPassword",
  "resetPasswordForEmail",
  "supabase.auth.signUp(",
  "auth.signUp({",
  "password:", // updateUser({ password }) and signUp({ email, password })
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

describe("passwordless auth", () => {
  it("has no password sign-in, sign-up or reset code in src/", () => {
    const offenders: string[] = [];
    for (const file of walk(join(process.cwd(), "src"))) {
      const text = readFileSync(file, "utf8");
      for (const token of FORBIDDEN) {
        if (text.includes(token)) offenders.push(`${file}: ${token}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
