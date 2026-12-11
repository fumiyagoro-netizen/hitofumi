import Image from "next/image";

interface Props {
  src?: string;
  name: string;
  size?: number;
  className?: string;
}

/** 作家画像。画像がない場合は名前の一文字目を置く */
export default function AuthorImage({ src, name, size = 64, className }: Props) {
  if (src) {
    return (
      <Image
        src={src}
        alt={name}
        width={size}
        height={size}
        className={`rounded-full object-cover ${className ?? ""}`}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={name}
      className={`flex items-center justify-center rounded-full bg-surface font-mincho font-bold text-mute ${className ?? ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {Array.from(name)[0]}
    </div>
  );
}
