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
    <nav aria-label="パンくずリスト" className="text-[12px] leading-none">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const label = item.label.length > 16 ? item.label.slice(0, 16) + "…" : item.label;

          return (
            <li key={i} className="flex items-center gap-2">
              {i > 0 && (
                <span aria-hidden className="text-line">
                  /
                </span>
              )}
              {isLast || !item.href ? (
                <span className="text-mute" aria-current={isLast ? "page" : undefined}>
                  {label}
                </span>
              ) : (
                <Link href={item.href} className="text-mute no-underline transition-colors hover:text-ink">
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
