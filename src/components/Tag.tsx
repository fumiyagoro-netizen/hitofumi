interface Props {
  children: React.ReactNode;
  bg?: string;
  color?: string;
  size?: "sm" | "md";
}

export default function Tag({
  children,
  bg = "rgba(255,255,255,0.1)",
  color = "rgba(255,255,255,0.75)",
  size = "md",
}: Props) {
  return (
    <span
      className={`font-gothic font-medium rounded-full whitespace-nowrap ${
        size === "sm" ? "text-[8px] px-1.5 py-[1px]" : "text-[10px] px-2.5 py-0.5"
      }`}
      style={{ background: bg, color }}
    >
      {children}
    </span>
  );
}
