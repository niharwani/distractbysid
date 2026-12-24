"use client";

import { useTransition } from "react";
import type { BlockKind } from "@/lib/home-blocks/types";
import { resetBlock } from "../../actions";

export function ResetButton({ id, kind }: { id: number; kind: BlockKind }) {
  const [pending, startTransition] = useTransition();

  function handle() {
    if (!confirm("Reset this block to design defaults?")) return;
    startTransition(() => resetBlock(id, kind));
  }

  return (
    <button type="button" className="admin-btn" disabled={pending} onClick={handle}>
      {pending ? "Resetting…" : "Reset"}
    </button>
  );
}
