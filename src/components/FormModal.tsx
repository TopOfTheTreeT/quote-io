"use client";

import { useState } from "react";
import { Modal } from "@/components/Modal";
import { PencilIcon } from "@/components/icons";

function isRedirectError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
  );
}

export function FormModal({
  title,
  action,
  submitLabel = "Save",
  triggerLabel,
  triggerIcon,
  triggerAriaLabel,
  triggerClassName,
  wide = false,
  size,
  children,
}: {
  title: string;
  action: (formData: FormData) => Promise<void>;
  submitLabel?: string;
  triggerLabel?: string;
  triggerIcon?: "edit";
  triggerAriaLabel?: string;
  triggerClassName?: string;
  wide?: boolean;
  size?: "default" | "wide" | "xl";
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      {triggerIcon === "edit" ? (
        <button
          type="button"
          className="icon-button"
          aria-label={triggerAriaLabel ?? `Edit ${title}`}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <PencilIcon />
        </button>
      ) : (
        <button
          type="button"
          className={triggerClassName}
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          {triggerLabel ?? title}
        </button>
      )}
      <Modal open={open} title={title} onClose={() => setOpen(false)} size={size ?? (wide ? "wide" : "default")}>
        {open ? (
          <form
            action={async (formData) => {
              try {
                setError(null);
                await action(formData);
                setOpen(false);
              } catch (caught) {
                if (isRedirectError(caught)) throw caught;
                setError(caught instanceof Error ? caught.message : "Could not save");
              }
            }}
            className="stack"
          >
            {children}
            {error ? <p className="form-error">{error}</p> : null}
            <div className="row modal-actions">
              <button type="submit">{submitLabel}</button>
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
