"use client";

import { useState } from "react";
import { Modal } from "@/components/Modal";
import { TrashIcon } from "@/components/icons";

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

  return (
    <>
      <button type="button" className="icon-button danger" aria-label={ariaLabel} onClick={() => setOpen(true)}>
        <TrashIcon />
      </button>
      <Modal open={open} title={title} onClose={() => setOpen(false)}>
        {open ? (
          <form
            action={async (formData) => {
              await action(formData);
              setOpen(false);
            }}
            className="stack"
          >
            <p className="muted">{message}</p>
            {children}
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
