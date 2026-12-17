// Google One Tap + Supabase: Google must receive the SHA-256 hex of the nonce,
// while Supabase's signInWithIdToken must receive the raw nonce.
export interface OneTapNonce {
  raw: string;
  hashed: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashNonce(raw: string): Promise<string> {
  const data = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(digest));
}

export async function createOneTapNonce(): Promise<OneTapNonce> {
  const raw = toHex(crypto.getRandomValues(new Uint8Array(32)));
  return { raw, hashed: await hashNonce(raw) };
}
