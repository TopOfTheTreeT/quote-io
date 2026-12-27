"use client";

import { useState } from "react";
import { Modal } from "@/components/Modal";
import { TrashIcon } from "@/components/icons";

function isRedirectError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

export function DeleteButton({
  action,
  title,
  message,
  ariaLabel,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  title: string;
  message: string;
  ariaLabel: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <button
        type="button"
        className="icon-button danger"
        aria-label={ariaLabel}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <TrashIcon />
      </button>
      <Modal open={open} title={title} onClose={() => setOpen(false)}>
        {open ? (
          <form
            action={async (formData) => {
              try {
                setError(null);
                await action(formData);
                setOpen(false);
              } catch (caught) {
                if (isRedirectError(caught)) throw caught;
                setError(caught instanceof Error ? caught.message : "Could not delete");
              }
            }}
            className="stack"
          >
            <p className="muted">{message}</p>
            {children}
            {error ? <p className="form-error">{error}</p> : null}
            <div className="row modal-actions">
              <button className="danger" type="submit">
                Delete
              </button>
              <button type="button" className="secondary" onClick={() => setOpen(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </>
  );
}
