import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "@beavle/auth/server";

export default async function RootPage() {
  const cookieStore = await cookies();
  const { user } = await getUser(cookieStore);

  if (user) {
    redirect("/account");
  }
  redirect("/login");
}
