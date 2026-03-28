interface Props {
  children: React.ReactNode;
  bg?: string;
  color?: string;
}

export default function Tag({
  children,
  bg = "rgba(255,255,255,0.1)",
  color = "rgba(255,255,255,0.75)",
}: Props) {
  return (
    <span
      className="text-[10px] font-gothic font-medium rounded-full px-2.5 py-0.5 whitespace-nowrap"
      style={{ background: bg, color }}
    >
      {children}
    </span>
  );
}
