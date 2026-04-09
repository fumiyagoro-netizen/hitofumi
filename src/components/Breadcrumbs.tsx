"use client";

import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface Props {
  items: BreadcrumbItem[];
}

export default function Breadcrumbs({ items }: Props) {
  return (
    <nav
      aria-label="パンくずリスト"
      className="font-gothic"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        fontSize: 12,
        lineHeight: 1,
        flexWrap: "wrap",
        padding: "0",
      }}
    >
      {items.map((item, i) => {
        const isLast = i === items.length - 1;
        const label =
          item.label.length > 16
            ? item.label.slice(0, 16) + "..."
            : item.label;

        return (
          <span key={i} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {i > 0 && (
              <span style={{ color: "rgba(255,255,255,0.2)", fontSize: 10 }}>
                /
              </span>
            )}
            {isLast || !item.href ? (
              <span style={{ color: "rgba(255,255,255,0.5)" }}>{label}</span>
            ) : (
              <Link
                href={item.href}
                style={{
                  color: "rgba(255,255,255,0.4)",
                  textDecoration: "none",
                  transition: "color 0.15s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.color = "var(--color-accent)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.color = "rgba(255,255,255,0.4)")
                }
              >
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
