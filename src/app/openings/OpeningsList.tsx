"use client";

import type { OpeningGroup } from "@/types/content";
import SentenceItem from "@/components/SentenceItem";

/** 書きだしの一覧。ブラウザの側でも組む（サーバーだけで組むと、文節ごとの区切りがページに2回入って重くなる） */
export default function OpeningsList({ groups }: { groups: OpeningGroup[] }) {
  return groups.map((g) => (
    <section
      key={g.key}
      id={g.key}
      className="wrap scroll-mt-[24px] pt-12 lg:pt-20"
      aria-labelledby={`${g.key}-heading`}
    >
      <h2 id={`${g.key}-heading`} className="mb-5 text-[20px] font-black leading-[1.35] tracking-[0.02em] lg:mb-7 lg:text-[26px]">
        {g.title}
      </h2>
      <div className="grid lg:grid-cols-2 lg:gap-x-16">
        {g.items.map(({ id, text, title, author }) => (
          <SentenceItem key={id} punchline={{ id, text }} work={{ title, author }} prefetch={false} />
        ))}
      </div>
    </section>
  ));
}
