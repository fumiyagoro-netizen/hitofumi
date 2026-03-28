"use client";

import { useRouter } from "next/navigation";

interface Props {
  label?: string;
  href?: string;
}

export default function BackButton({ label = "もどる", href }: Props) {
  const router = useRouter();

  return (
    <button
      onClick={() => (href ? router.replace(href) : router.back())}
      className="flex items-center gap-1.5 bg-transparent border-none cursor-pointer font-gothic text-[13px] font-semibold py-2"
      style={{ color: "var(--color-accent)" }}
    >
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      {label}
    </button>
  );
}
