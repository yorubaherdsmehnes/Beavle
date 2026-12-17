import { describe, expect, it } from "vitest";
import { createOneTapNonce, hashNonce } from "./onetap-nonce";

describe("onetap nonce", () => {
  it("hashes to the known SHA-256 hex", async () => {
    expect(await hashNonce("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("returns a raw nonce and its matching hash, different each time", async () => {
    const a = await createOneTapNonce();
    const b = await createOneTapNonce();
    expect(a.raw).toMatch(/^[0-9a-f]{64}$/);
    expect(a.hashed).toBe(await hashNonce(a.raw));
    expect(a.raw).not.toBe(b.raw);
  });
});
