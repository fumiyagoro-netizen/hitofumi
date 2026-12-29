import Link from "next/link";
import type { ReactNode } from "react";

interface Props {
  title: ReactNode;
  sub?: ReactNode;
  /** prefetch: false は、目に入っただけでは行き先を先に読み込まない（重いページ用） */
  link?: { href: string; label: string; prefetch?: false };
  as?: "h1" | "h2" | "h3";
  className?: string;
}

/** セクションの見出し（太いゴシック）。右に「すべて見る」などのリンク */
export default function SectionHead({ title, sub, link, as: Tag = "h2", className = "" }: Props) {
  return (
    <div className={`mb-5 flex items-end justify-between gap-4 lg:mb-7 ${className}`}>
      <div className="min-w-0">
        <Tag className="text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:text-[26px]">{title}</Tag>
        {sub && <p className="mt-1.5 text-[13px] leading-[1.6] text-mute">{sub}</p>}
      </div>
      {link && (
        <Link
          href={link.href}
          prefetch={link.prefetch}
          className="shrink-0 pb-0.5 text-[13px] font-bold underline decoration-line decoration-1 underline-offset-[6px] transition-colors hover:decoration-ink"
        >
          {link.label}
        </Link>
      )}
    </div>
  );
}
