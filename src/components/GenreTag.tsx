import type { Genre } from "@/types/content";

interface Props {
  genre: Genre;
  size?: "sm" | "md";
}

/** ジャンルの小さな札（色分けはしない） */
export default function GenreTag({ genre, size = "md" }: Props) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full text-mute shadow-[inset_0_0_0_1px_var(--line)] ${
        size === "sm" ? "h-[18px] px-1.5 text-[10px]" : "h-[22px] px-2.5 text-[11px]"
      }`}
    >
      {genre}
    </span>
  );
}
