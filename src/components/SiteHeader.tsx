"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import { NAV_ITEMS, isActivePath } from "@/components/navItems";
import Logo from "@/components/Logo";

interface Props {
  /** 右側に置く操作（テーマ切替の左） */
  right?: ReactNode;
}

/**
 * 一覧系ページの共通ヘッダー。
 * モバイル: ロゴ + 操作。デスクトップ: ロゴ + ナビ + 操作（下のナビは隠れる）。
 */
export default function SiteHeader({ right }: Props) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 bg-ground pt-[var(--safe-top)]">
      <div className="wrap flex h-14 items-center justify-between gap-6 lg:h-[72px]">
        <Link href="/" aria-label="ひとふみ ホーム" className="flex shrink-0 items-center">
          <Logo title="" className="h-[21px] lg:h-[24px]" />
        </Link>

        <nav aria-label="メイン" className="hidden flex-1 items-center gap-8 lg:flex">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative py-2 text-[14px] no-underline transition-colors ${
                  active ? "font-bold text-ink" : "text-mute hover:text-ink"
                }`}
              >
                {item.label}
                {active && <span className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-ink" />}
              </Link>
            );
          })}
        </nav>

        <div className="-mr-2 flex items-center gap-1">
          {right}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
