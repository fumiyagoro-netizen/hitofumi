import { Fragment } from "react";
import { splitPhraseUnits } from "@/lib/phrases";

/**
 * 一文を文節らしいまとまりで区切り、まとまりの間だけで改行させる。
 * 句読点と直前の字などは <span class="whitespace-nowrap"> で離さない。
 * 親に .sentence-display が付いている前提。
 */
export default function Phrases({ text }: { text: string }) {
  // 元の文に改行があれば、そこは必ず改行する（nowrap のまとまりの中で改行が消えないよう、行ごとに分けて組む）
  const lines = text.split("\n");
  if (lines.length > 1) {
    return (
      <>
        {lines.map((line, li) => (
          <Fragment key={li}>
            {li > 0 && <br />}
            <PhraseLine text={line} />
          </Fragment>
        ))}
      </>
    );
  }
  return <PhraseLine text={text} />;
}

function PhraseLine({ text }: { text: string }) {
  return (
    <>
      {splitPhraseUnits(text).map((units, gi) => (
        <Fragment key={gi}>
          {gi > 0 && <wbr />}
          {units.map((u, ui) =>
            u.length > 1 ? (
              <span key={ui} className="whitespace-nowrap">
                {u}
              </span>
            ) : (
              <Fragment key={ui}>{u}</Fragment>
            ),
          )}
        </Fragment>
      ))}
    </>
  );
}
