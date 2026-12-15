import { describe, expect, it, vi } from "vitest";
import { ERROR_ID_PATTERN, newErrorId, publicError } from "../client";

describe("publicError", () => {
  it("shows only a short message and an error ID, never the real error text", () => {
    const write = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const text = publicError(new Error("password authentication failed for user postgres"), "test/a");
    expect(text).toMatch(/^Something went wrong\. Error ID: ERR-[0-9A-F]{8}$/);
    expect(text).not.toMatch(/password|postgres/);
    write.mockRestore();
  });

  it("logs the real details on the server under the same ID", () => {
    const write = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const text = publicError({ message: "relation missing", code: "42P01" }, "test/where");
    const id = text.split("Error ID: ")[1];
    const line = JSON.parse(String(write.mock.calls[0][0]));
    expect(line).toMatchObject({ level: "error", errorId: id, id, context: "test/where", code: "42P01" });
    expect(line.message).toContain("relation missing");
    write.mockRestore();
  });

  it("makes well-formed IDs", () => {
    expect(newErrorId()).toMatch(ERROR_ID_PATTERN);
  });
});
