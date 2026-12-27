"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LayoutUploadForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        setWarning(null);
        const form = event.currentTarget;
        const response = await fetch(`/api/projects/${projectId}/layout`, {
          method: "POST",
          body: new FormData(form),
        });
        const payload = (await response.json()) as { error?: string; warning?: string | null };
        setBusy(false);
        if (!response.ok) {
          setError(payload.error ?? "Upload failed");
          return;
        }
        setWarning(payload.warning ?? null);
        form.reset();
        router.refresh();
      }}
    >
      <label>
        STEP layout (.stp / .step)
        <input name="file" type="file" accept=".stp,.step" required />
      </label>
      <label>
        Notes
        <input name="notes" placeholder="Revision notes" />
      </label>
      <button type="submit" disabled={busy}>
        {busy ? "Uploading…" : "Upload layout"}
      </button>
      {error ? <p className="badge warn">{error}</p> : null}
      {warning ? <p className="muted">{warning}</p> : null}
    </form>
  );
}
