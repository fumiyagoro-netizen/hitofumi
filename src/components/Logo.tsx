import { LOGO_HEIGHT, LOGO_PATH, LOGO_WIDTH } from "@/lib/logo";

/** ひとふみのロゴ。文字の色（currentColor）で描く。高さは className で決める */
export default function Logo({ className = "", title = "ひとふみ" }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}
      className={`block w-auto ${className}`}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <path d={LOGO_PATH} fill="currentColor" />
    </svg>
  );
}
