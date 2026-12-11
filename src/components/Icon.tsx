/**
 * サイト共通の線アイコン（線幅 1.75 / 24px グリッド）
 */

export type IconName =
  | "home"
  | "search"
  | "shelf"
  | "heart"
  | "clock"
  | "share"
  | "back"
  | "close"
  | "chevron-left"
  | "chevron-right"
  | "arrow-right"
  | "sun"
  | "moon"
  | "chart"
  | "bookmark"
  | "plus"
  | "check";

interface Props {
  name: IconName;
  size?: number;
  filled?: boolean;
  strokeWidth?: number;
  className?: string;
}

export default function Icon({ name, size = 20, filled = false, strokeWidth = 1.75, className }: Props) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20H4z" fill={filled ? "currentColor" : "none"} />
        </svg>
      );
    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      );
    case "shelf":
      return (
        <svg {...common}>
          <path d="M5 4h3v16H5zM10.5 4h3v16h-3z" fill={filled ? "currentColor" : "none"} />
          <path d="m16 5.2 2.9-.8 3.1 15.4-2.9.8z" fill={filled ? "currentColor" : "none"} />
        </svg>
      );
    case "heart":
      return (
        <svg {...common}>
          <path
            d="M12 19.5s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z"
            fill={filled ? "currentColor" : "none"}
          />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" fill={filled ? "currentColor" : "none"} />
          <path d="M12 8v4.5l3 1.8" stroke={filled ? "var(--ground)" : "currentColor"} />
        </svg>
      );
    case "share":
      return (
        <svg {...common}>
          <path d="M12 15V4M8 7.5 12 4l4 3.5" />
          <path d="M6 11v8.5h12V11" />
        </svg>
      );
    case "back":
      return (
        <svg {...common}>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case "chevron-left":
      return (
        <svg {...common}>
          <path d="m15 5-7 7 7 7" />
        </svg>
      );
    case "chevron-right":
      return (
        <svg {...common}>
          <path d="m9 5 7 7-7 7" />
        </svg>
      );
    case "arrow-right":
      return (
        <svg {...common}>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      );
    case "sun":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
      );
    case "moon":
      return (
        <svg {...common}>
          <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />
        </svg>
      );
    case "chart":
      return (
        <svg {...common}>
          <path d="M5 20V12M12 20V5M19 20v-5" />
        </svg>
      );
    case "bookmark":
      return (
        <svg {...common}>
          <path d="M7 4h10v16l-5-3.5L7 20z" fill={filled ? "currentColor" : "none"} />
        </svg>
      );
    case "plus":
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      );
  }
}
