"use client";

import { useRef, useState, useEffect, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Minimum height before content loads (prevents layout shift) */
  minHeight?: number;
  /** Root margin for IntersectionObserver (load before visible) */
  rootMargin?: string;
}

/**
 * Defers rendering of children until the section enters (or is near) the viewport.
 * Uses IntersectionObserver with a generous rootMargin so content loads
 * slightly before the user scrolls to it.
 */
export default function LazySection({ children, minHeight = 200, rootMargin = "400px 0px" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref} style={visible ? undefined : { minHeight }}>
      {visible ? children : null}
    </div>
  );
}
