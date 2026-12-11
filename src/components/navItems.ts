import type { IconName } from "@/components/Icon";

export const NAV_ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "ホーム", icon: "home" },
  { href: "/search", label: "さがす", icon: "search" },
  { href: "/bookshelf", label: "本棚", icon: "shelf" },
  { href: "/favorites", label: "お気に入り", icon: "heart" },
  { href: "/history", label: "履歴", icon: "clock" },
];

export function isActivePath(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
