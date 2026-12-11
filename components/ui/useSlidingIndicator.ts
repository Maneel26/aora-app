"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface IndicatorPosition {
  /** Left offset of the active item inside the container, px. */
  x: number;
  /** Width of the active item, px. */
  width: number;
  /** False for the very first placement, so the indicator appears in place instead of sliding in from 0. */
  animate: boolean;
}

/**
 * One selection marker that glides between items (tab bars). The container must be `position:
 * relative`; the active item carries `data-indicator-active="true"`. Re-measures when the active
 * item changes, when the container or any item resizes (viewport, responsive layout, counts changing
 * a label's width) and once web fonts finish loading. The caller moves the marker with transforms
 * only (`translate` + `scale`), never width/left.
 */
export function useSlidingIndicator(activeKey: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<IndicatorPosition | null>(null);

  const measure = useCallback(() => {
    const container = containerRef.current;
    const active = container?.querySelector<HTMLElement>('[data-indicator-active="true"]');
    if (!container || !active) {
      setPosition(null);
      return;
    }
    const x = active.offsetLeft;
    const width = active.offsetWidth;
    setPosition((prev) => (prev && prev.x === x && prev.width === width ? prev : { x, width, animate: prev !== null }));
  }, []);

  // Before paint, so a selection change never shows the marker under the old tab for a frame.
  useLayoutEffect(measure, [activeKey, measure]);

  // Arm the glide one frame after the first placement, so it is ready before the first selection.
  const placed = position !== null && !position.animate;
  useEffect(() => {
    if (!placed) return;
    const raf = requestAnimationFrame(() => setPosition((prev) => (prev ? { ...prev, animate: true } : prev)));
    return () => cancelAnimationFrame(raf);
  }, [placed]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    for (const child of Array.from(container.children)) observer.observe(child);
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [measure, activeKey]);

  return { containerRef, position };
}
