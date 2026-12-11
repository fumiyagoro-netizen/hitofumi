"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { NAV_ITEMS, isActivePath } from "@/components/navItems";

/** 下のナビを出さないページ（読書・一文・作品・作家の詳細） */
const HIDDEN_PATHS = ["/punchline/", "/work/", "/author/", "/font-test"];

/** モバイル用の下のナビ。デスクトップではヘッダーのナビに替わる */
export default function BottomNav() {
  const pathname = usePathname();

  if (HIDDEN_PATHS.some((p) => pathname.startsWith(p))) return null;

  return (
    <nav
      aria-label="メイン"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-ground lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto flex h-[58px] max-w-[560px] items-stretch">
        {NAV_ITEMS.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`press flex flex-1 flex-col items-center justify-center gap-[3px] no-underline ${
                active ? "text-ink" : "text-mute"
              }`}
            >
              <Icon name={item.icon} size={22} filled={active} strokeWidth={active ? 2 : 1.75} />
              <span className={`text-[10px] leading-none ${active ? "font-bold" : "font-medium"}`}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
