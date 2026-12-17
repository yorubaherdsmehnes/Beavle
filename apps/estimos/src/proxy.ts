import { type NextRequest } from "next/server";
import { updateSessionProxy } from "@beavle/auth/server";

// Refreshes the shared beavle-session cookie (Domain=.beavle.com in production) on every page request.
// It only refreshes the session; the access decision is made on the server in the page via @beavle/access/server.
export async function proxy(request: NextRequest) {
  const { response } = await updateSessionProxy(request);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
