import { redirect } from "next/navigation";

// Beavle no longer uses passwords. Old bookmarks and emailed links land on the sign-in page.
export default function Page() {
  redirect(
    "/login?message=" +
      encodeURIComponent(
        "Beavle no longer uses passwords. Enter your email and we'll send you a sign-in link.",
      ),
  );
}
