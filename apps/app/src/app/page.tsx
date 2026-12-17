import { MODULES } from "@beavle/config";
import { appOrigin, plansUrl } from "@beavle/auth";
import { getAccess } from "@beavle/access/server";

// The launcher: signed-in users see the modules their active subscriptions include and open each on its own subdomain.
export default async function Home() {
  const { user, modules } = await getAccess({ app: "app" });
  const active = new Set<string>(modules);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: "3rem", maxWidth: 880, margin: "0 auto" }}>
      <h1>Beavle</h1>
      <p>
        Signed in as <code>{user.email ?? user.id}</code> · <a href={`${appOrigin("account")}/account`}>Account</a> ·{" "}
        <a href={`${appOrigin("account")}/plans`}>Plans</a>
      </p>
      <form action={`${appOrigin("account")}/auth/signout?return_to=${encodeURIComponent(appOrigin("app"))}`} method="post">
        <button type="submit">Sign out</button>
      </form>
      {modules.length === 0 ? (
        <p>You do not have an active plan yet. <a href={plansUrl()}>Choose a plan</a> to unlock modules.</p>
      ) : null}
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
        {MODULES.map((m) => {
          const open = active.has(m.slug);
          return (
            <li key={m.slug} style={{ border: "1px solid #ccc", borderRadius: 8, padding: "1rem" }}>
              <strong>{m.name}</strong> <small>{m.code}</small>
              <div>{m.desc}</div>
              {open ? (
                <a href={appOrigin(m.slug)}>Open {m.name}</a>
              ) : (
                <a href={plansUrl(m.slug)}>Not in your plan. See plans</a>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
