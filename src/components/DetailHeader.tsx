"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import BackButton from "@/components/BackButton";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";

interface Props {
  /** もどる先（省略時はブラウザの「戻る」） */
  backHref?: string;
  backLabel?: string;
  /** 右側に置く操作（テーマ切替の左） */
  right?: ReactNode;
}

/**
 * 詳細ページ（作品・一文の背景・作家など）の共通ヘッダー。
 * 左: もどる（デスクトップではロゴも）。右: 操作 + 白黒の切替。
 */
export default function DetailHeader({ backHref, backLabel, right }: Props) {
  return (
    <header className="sticky top-0 z-40 bg-ground pt-[var(--safe-top)]">
      <div className="wrap flex h-14 items-center justify-between lg:h-[72px]">
        <div className="-ml-2 flex items-center gap-3">
          <BackButton href={backHref} label={backLabel} />
          <Link href="/" aria-label="ひとふみ ホーム" className="hidden lg:block">
            <Logo title="" className="h-[20px]" />
          </Link>
        </div>
        <div className="-mr-2 flex items-center gap-1">
          {right}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
