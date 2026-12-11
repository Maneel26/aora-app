"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { ThemePreference, readThemePreference, setThemePreference } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/**
 * System / Light / Dark — a quiet segmented control. Stage 46B: the options are equal width and ONE
 * raised tile glides beneath the selected one (translate only). The theme itself still switches
 * instantly — only the control's marker moves.
 */
export function AppearanceControl() {
  const [value, setValue] = useState<ThemePreference>("system");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Browser-only preference; read after mount so server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValue(readThemePreference());
    // Let the tile settle on the stored option before it is allowed to glide.
    const raf = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const index = OPTIONS.findIndex((o) => o.value === value);

  return (
    <div role="radiogroup" aria-label="Appearance" className="relative inline-grid grid-cols-3 rounded-control bg-wash p-0.5">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-[6px] bg-paper-raised shadow-control ring-1 ring-hairline ${ready ? "motion-indicator" : ""}`}
        style={{ translate: `${index * 100}% 0` }}
      />
      {OPTIONS.map(({ value: v, label, icon: Icon }) => {
        const selected = v === value;
        return (
          <button
            key={v}
            role="radio"
            aria-checked={selected}
            onClick={() => {
              setValue(v);
              setThemePreference(v);
            }}
            className={`motion-interactive relative inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] px-3 text-meta cursor-pointer ${
              selected ? "font-medium text-ink" : "text-ink-secondary hover:text-ink"
            }`}
          >
            <Icon size={14} strokeWidth={1.75} className={`motion-interactive ${selected ? "text-accent" : "text-ink-tertiary"}`} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
