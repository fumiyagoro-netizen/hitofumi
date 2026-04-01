import type { Genre } from "@/types/content";

const genreStyle: Record<Genre, { bg: string; color: string }> = {
  "小説":     { bg: "rgba(116,185,255,0.18)", color: "rgba(116,185,255,0.9)" },
  "童話":     { bg: "rgba(253,203,110,0.18)", color: "rgba(253,203,110,0.9)" },
  "エッセイ": { bg: "rgba(85,239,196,0.18)",  color: "rgba(85,239,196,0.9)" },
  "評論・思想": { bg: "rgba(162,155,254,0.18)", color: "rgba(162,155,254,0.9)" },
  "詩":       { bg: "rgba(253,121,168,0.18)", color: "rgba(253,121,168,0.9)" },
  "戯曲":     { bg: "rgba(255,159,67,0.18)",  color: "rgba(255,159,67,0.9)" },
};

interface Props {
  genre: Genre;
  size?: "sm" | "md";
}

export default function GenreTag({ genre, size = "md" }: Props) {
  const s = genreStyle[genre] ?? genreStyle["小説"];
  return (
    <span
      className={`font-gothic font-semibold rounded-full whitespace-nowrap ${
        size === "sm" ? "text-[8px] px-1.5 py-[1px]" : "text-[10px] px-2.5 py-0.5"
      }`}
      style={{ background: s.bg, color: s.color }}
    >
      {genre}
    </span>
  );
}
