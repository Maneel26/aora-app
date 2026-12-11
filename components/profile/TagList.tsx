"use client";

import { useState } from "react";
import { X, Plus } from "lucide-react";
import { useChipPresence } from "@/components/ui/useChipPresence";

interface TagListProps {
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
}

export function TagList({ items, onChange, placeholder = "Add…" }: TagListProps) {
  const [draft, setDraft] = useState("");
  const { chipClass, remove: removeWithExit, isLeaving } = useChipPresence(items);

  function commitDraft() {
    const value = draft.trim();
    if (value && !items.includes(value)) {
      onChange([...items, value]);
    }
    setDraft("");
  }

  function remove(item: string) {
    if (isLeaving(item)) return;
    // The chip fades/shrinks first; the list (and its persistence) changes once it has gone.
    removeWithExit(item, () => onChange(items.filter((i) => i !== item)));
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => (
        <span key={item} className={`inline-flex h-8 items-center gap-1 rounded-control bg-paper-selected pl-2.5 pr-1 text-meta font-medium text-ink ${chipClass(item)}`}>
          {item}
          <button
            onClick={() => remove(item)}
            aria-label={`Remove ${item}`}
            className="flex h-6 w-6 items-center justify-center rounded-[6px] text-ink-tertiary motion-interactive motion-press-icon hover:bg-wash hover:text-ink cursor-pointer"
          >
            <X size={12} strokeWidth={2} />
          </button>
        </span>
      ))}

      <span className="inline-flex h-8 items-center gap-0.5 rounded-control border border-dashed border-border-strong pl-2.5 pr-1 motion-interactive focus-within:border-accent focus-within:border-solid">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitDraft();
            }
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-[112px] border-none bg-transparent text-meta text-ink placeholder:text-ink-tertiary focus:outline-none"
        />
        <button onClick={commitDraft} aria-label="Add" className="flex h-6 w-6 items-center justify-center rounded-[6px] text-ink-tertiary motion-interactive motion-press-icon hover:bg-paper-hover hover:text-ink cursor-pointer">
          <Plus size={13} strokeWidth={1.75} />
        </button>
      </span>
    </div>
  );
}
