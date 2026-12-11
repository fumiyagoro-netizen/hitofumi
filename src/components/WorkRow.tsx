import Link from "next/link";
import type { WorkMeta } from "@/types/content";
import { readingTime } from "@/lib/format";

interface Props {
  work: Pick<WorkMeta, "work_id" | "title" | "author" | "reading_time_min">;
  href?: string;
  /** 0〜1。指定すると読書の進み具合を出す */
  progress?: number;
  /** 作者名を出さない（作家ページなど） */
  hideAuthor?: boolean;
  /** 作者名の右に添える文字（年など） */
  note?: string;
}

/** 作品の行: 題名（明朝）・作者・読む時間（数字） */
export default function WorkRow({ work, href, progress, hideAuthor = false, note }: Props) {
  const pct = progress !== undefined ? Math.max(0, Math.min(100, Math.round(progress * 100))) : null;

  return (
    <Link
      href={href ?? `/work/${work.work_id}`}
      className="press group flex items-center gap-4 border-t border-line py-4 no-underline lg:py-5"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-mincho text-[18px] font-bold leading-[1.5] lg:text-[20px]">
          <span className="decoration-1 underline-offset-[5px] group-hover:underline">{work.title}</span>
        </p>
        {(!hideAuthor || note) && (
          <p className="mt-0.5 truncate text-[13px] text-mute">
            {!hideAuthor && work.author}
            {note && <span className={hideAuthor ? "" : "ml-2.5"}>{note}</span>}
          </p>
        )}
        {pct !== null && (
          <div className="mt-2.5 flex items-center gap-3">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
            </div>
            <span className="num shrink-0 text-[12px] text-mute">{pct}%</span>
          </div>
        )}
      </div>
      {pct === null && (
        <p className="shrink-0 text-[12px] text-mute">
          <span className="num mr-0.5 text-[20px] font-medium text-ink">{readingTime(work.reading_time_min).value}</span>
          {readingTime(work.reading_time_min).unit}
        </p>
      )}
    </Link>
  );
}
