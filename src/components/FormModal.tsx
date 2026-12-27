"use client";

import { useState } from "react";
import { Modal } from "@/components/Modal";
import { PencilIcon } from "@/components/icons";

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

  return (
    <>
      {triggerIcon === "edit" ? (
        <button
          type="button"
          className="icon-button"
          aria-label={triggerAriaLabel ?? `Edit ${title}`}
          onClick={() => setOpen(true)}
        >
          <PencilIcon />
        </button>
      ) : (
        <button type="button" className={triggerClassName} onClick={() => setOpen(true)}>
          {triggerLabel ?? title}
        </button>
      )}
      <Modal open={open} title={title} onClose={() => setOpen(false)} size={size ?? (wide ? "wide" : "default")}>
        {open ? (
          <form
            action={async (formData) => {
              await action(formData);
              setOpen(false);
            }}
            className="stack"
          >
            {children}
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
