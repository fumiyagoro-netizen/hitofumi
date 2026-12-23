/**
 * 空行に意味がある章か（詩の連の切れ目、場面の変わり目）。
 * 段落ごとに空行をはさむ組み方の章では、空行は段落の区切りにすぎないので広げない。
 * 行を続けて組んである章（詩歌や、段落を改行だけで分けた小説）でだけ、空行を余白として見せる。
 */
export function blankLinesMatter(text: string): boolean {
  const lines = text.split("\n");
  let filled = 0;
  let adjacent = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    filled++;
    if (lines[i + 1]?.trim()) adjacent++;
  }
  return filled > 3 && adjacent / filled > 0.5;
}
