import { localHost, prodHost } from "@beavle/config";

export function buildCheckoutReturnUrl(reference: string): string {
  const base =
    process.env.NODE_ENV === "production"
      ? `https://${prodHost("account")}`
      : `http://${localHost("account")}`;
  const url = new URL("/checkout/return", base);
  url.searchParams.set("reference", reference);
  return url.toString();
}
