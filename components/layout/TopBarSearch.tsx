"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";
import { TOP_BAR_SLOT_ID } from "@/components/layout/TopBar";

/**
 * A page-owned search, mounted into the shell's top bar (the page owns the state; the bar only
 * provides the place). ⌘K / Ctrl K focuses it. The placeholder names exactly what it matches.
 */
export function TopBarSearch({ value, onChange, placeholder = "Search roles or companies" }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [shortcut, setShortcut] = useState("Ctrl K");

  useEffect(() => {
    // The slot and navigator are browser-only; set after mount so server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlot(document.getElementById(TOP_BAR_SLOT_ID));
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘K");
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!slot) return null;

  return createPortal(
    <div className="relative w-full max-w-[440px]">
      <Search size={15} strokeWidth={1.75} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 w-full rounded-control border border-border bg-paper pl-8 pr-12 text-meta text-ink motion-interactive placeholder:text-ink-tertiary hover:border-border-strong focus:border-accent focus:bg-paper-raised focus:outline-none focus:ring-3 focus:ring-accent/15"
      />
      <kbd className="pointer-events-none absolute right-2 top-1/2 hidden h-5 -translate-y-1/2 items-center rounded-[4px] border border-border bg-paper-raised px-1.5 font-sans text-caption text-ink-tertiary sm:flex">
        {shortcut}
      </kbd>
    </div>,
    slot
  );
}
