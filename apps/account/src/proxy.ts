import { type NextRequest } from "next/server";
import { updateSessionProxy } from "@beavle/auth/server";

export async function proxy(request: NextRequest) {
  const { response } = await updateSessionProxy(request);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
