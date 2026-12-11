import { ReactNode } from "react";

/** Re-mounts on every navigation, so each page's content settles in (off for reduced motion). */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="aora-page-in md:h-full">{children}</div>;
}
