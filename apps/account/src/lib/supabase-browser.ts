"use client";

import { createBrowserSupabase } from "@beavle/auth";

export function getBrowserSupabase() {
  return createBrowserSupabase();
}
