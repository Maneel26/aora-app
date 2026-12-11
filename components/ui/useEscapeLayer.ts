"use client";

import { useEffect, useRef } from "react";

/** Open layers, oldest first. Escape only ever closes the newest one. */
const stack: symbol[] = [];

/**
 * Escape closes the topmost open layer only (Stage 46C). A layer joins the stack when it opens and
 * leaves it the moment it closes — before its exit animation — so a second Escape goes to the layer
 * underneath, never back to one that is already on its way out.
 */
export function useEscapeLayer(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const id = Symbol("layer");
    stack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || stack[stack.length - 1] !== id || e.defaultPrevented) return;
      e.preventDefault();
      close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const i = stack.indexOf(id);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [open]);
}
