"use client";

import { RefObject, useEffect, useRef } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Focus for drawers (Stage 46C).
 * - On open, remembers what opened it and moves focus into the layer (its container, tabIndex=-1, so
 *   a mouse click shows no ring), unless focus is already inside.
 * - While it is open, whatever the person focuses outside it (another row, requirement or project
 *   they switch to) becomes the new return target; focus is left where they clicked.
 * - On close, focus returns to the trigger — only if focus was inside the layer (or lost to <body>), so
 *   it never steals focus from somewhere the person has since moved to. The browser's normal minimal
 *   scroll applies; nothing animates.
 * - `trap` (modal layers only): Tab / Shift+Tab cycle inside the layer.
 */
export function useLayerFocus(ref: RefObject<HTMLElement | null>, open: boolean, { objectKey, trap = false }: { objectKey?: string | null; trap?: boolean } = {}) {
  const trigger = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    const layer = ref.current;
    const active = document.activeElement as HTMLElement | null;
    const outside = active && active !== document.body && !layer?.contains(active);
    if (open) {
      if (outside) trigger.current = active; // what opened it
      if (!wasOpen.current && layer && !layer.contains(document.activeElement)) layer.focus({ preventScroll: true });
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      const focusLost = !active || active === document.body || (layer?.contains(active) ?? false);
      const target = trigger.current;
      if (focusLost && target?.isConnected) target.focus();
    }
  }, [open, objectKey, ref]);

  // Switching to another object from outside the layer moves the return target with it.
  useEffect(() => {
    if (!open) return;
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target !== document.body && !ref.current?.contains(target)) trigger.current = target;
    };
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open, ref]);

  useEffect(() => {
    if (!open || !trap) return;
    const onKey = (e: KeyboardEvent) => {
      const layer = ref.current;
      if (e.key !== "Tab" || !layer) return;
      const items = Array.from(layer.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === layer)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, trap, ref]);
}
