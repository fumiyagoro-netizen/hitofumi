import Link from "next/link";
import type { Punchline, WorkMeta } from "@/types/content";
import Phrases from "@/components/Phrases";

type Size = "lg" | "md" | "sm";

interface Props {
  punchline: Pick<Punchline, "id" | "text">;
  work?: Pick<WorkMeta, "title" | "author">;
  size?: Size;
  href?: string;
  /** 上の罫を引かない（リストの先頭など） */
  noRule?: boolean;
  /** 読みやすく直した文のとき、下に小さく並べる原文 */
  original?: string;
  /** その呼び方（日本語訳の作品では「訳文」） */
  originalLabel?: string;
  /** 作品名の代わりに出す補足（感情など） */
  note?: string;
  /** false: 目に入っただけでは、行き先を先に読み込まない（長い一覧で通信を増やさない） */
  prefetch?: false;
}

const textSize: Record<Size, string> = {
  lg: "text-[24px] leading-[1.65] lg:text-[30px]",
  md: "text-[19px] leading-[1.75] lg:text-[22px]",
  sm: "text-[16px] leading-[1.8]",
};

/**
 * 一文の行。明朝で大きく組み、下に作者『作品』。文節の途中では改行しない。
 * 触れるとマーカーが引かれる。
 */
export default function SentenceItem({ punchline, work, size = "md", href, noRule = false, original, originalLabel = "原文", note, prefetch }: Props) {
  return (
    <Link
      href={href ?? `/punchline/${punchline.id}`}
      prefetch={prefetch}
      className={`sentence-link group block no-underline ${noRule ? "" : "border-t border-line"} ${
        size === "sm" ? "py-5" : "py-6 lg:py-8"
      }`}
    >
      <p className={`sentence sentence-display whitespace-pre-line font-bold ${textSize[size]}`}>
        <span className="sentence-text">
          <Phrases text={punchline.text} />
        </span>
      </p>
      {original && (
        <p className="mt-3 text-[13px] leading-[1.9] text-mute lg:text-[14px]">
          <span className="mr-2 text-[11px]">{originalLabel}</span>
          <span className="font-mincho">{original}</span>
        </p>
      )}
      {(work || note) && (
        <p className="mt-3 text-[13px] leading-[1.6] text-mute">
          {work && (
            <>
              {work.author}
              <span className="font-mincho">『{work.title}』</span>
            </>
          )}
          {note && <span className={work ? "ml-3" : ""}>{note}</span>}
        </p>
      )}
    </Link>
  );
}
