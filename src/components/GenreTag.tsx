import type { Genre } from "@/types/content";

const genreColor: Record<Genre, string> = {
  "小説":     "#74B9FF",
  "童話":     "#FDCB6E",
  "エッセイ": "#55EFC4",
  "評論・思想": "#A29BFE",
  "詩・短歌・俳句": "#FD79A8",
  "戯曲":     "#FF9F43",
};

interface Props {
  genre: Genre;
  size?: "sm" | "md";
}

export default function GenreTag({ genre, size = "md" }: Props) {
  const color = genreColor[genre] ?? genreColor["小説"];
  return (
    <span
      className={`font-gothic font-semibold rounded-full whitespace-nowrap backdrop-blur-[6px] ${
        size === "sm" ? "text-[8px] px-1.5 py-[1px]" : "text-[10px] px-2.5 py-0.5"
      }`}
      style={{
        background: "rgba(0,0,0,0.5)",
        color,
        border: `1px solid ${color}33`,
      }}
    >
      {genre}
    </span>
  );
}
