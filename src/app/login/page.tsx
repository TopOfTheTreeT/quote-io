import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions/auth";
import { getSessionUser } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/projects");
  const params = await searchParams;
  return (
    <div className="auth-wrap">
      <form action={loginAction} className="panel auth-card stack">
        <h1 className="page-title">Sign in to QuoteIO</h1>
        <p className="muted">Local email and password for this deployment.</p>
        {params.error ? <p className="badge warn">Invalid email or password.</p> : null}
        <input type="hidden" name="next" value={params.next ?? "/projects"} />
        <label>
          Email
          <input name="email" type="email" required autoComplete="username" />
        </label>
        <label>
          Password
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button type="submit">Sign in</button>
        <p className="muted">
          Demo: admin@quoteio.local / engineer@quoteio.local / viewer@quoteio.local
          <br />
          Password: QuoteIO-Demo-2026
        </p>
        <a href="/signup">Create an account</a>
      </form>
    </div>
  );
}
