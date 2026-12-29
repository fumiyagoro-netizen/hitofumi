/** 言葉を探すときに比べる形。句読点・かぎ・空白を除き、全角の英数字と、かたかな・ひらがなの違いをそろえる */
export function searchKey(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s、。，．・！？!?,.…―—「」『』()（）]/g, "")
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** 入力を、空白で区切った言葉に分ける。記号だけの言葉は除く */
export function searchTerms(query: string): string[] {
  return query
    .split(/[\s　]+/)
    .map(searchKey)
    .filter(Boolean);
}
