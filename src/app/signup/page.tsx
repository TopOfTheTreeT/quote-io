import { signupAction } from "@/app/actions/auth";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="auth-wrap">
      <form action={signupAction} className="panel auth-card stack">
        <h1 className="page-title">Create QuoteIO account</h1>
        {params.error === "exists" ? <p className="badge warn">That email is already registered.</p> : null}
        {params.error === "invalid" ? <p className="badge warn">Name, email, and an 8+ character password are required.</p> : null}
        <label>
          Name
          <input name="name" required />
        </label>
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" minLength={8} required />
        </label>
        <button type="submit">Create account</button>
        <a href="/login">Back to sign in</a>
      </form>
    </div>
  );
}
