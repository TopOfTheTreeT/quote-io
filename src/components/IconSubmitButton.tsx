"use client";

import { ChevronDownIcon, ChevronUpIcon } from "@/components/icons";

export function IconSubmitButton({
  label,
  icon,
}: {
  label: string;
  icon: "up" | "down";
}) {
  return (
    <button type="submit" className="icon-button" aria-label={label} title={label}>
      {icon === "up" ? <ChevronUpIcon /> : <ChevronDownIcon />}
    </button>
  );
}
