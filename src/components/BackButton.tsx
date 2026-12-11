"use client";

import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";

interface Props {
  label?: string;
  href?: string;
}

export default function BackButton({ label = "もどる", href }: Props) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => (href ? router.replace(href) : router.back())}
      className="icon-btn"
      aria-label={label}
      title={label}
    >
      <Icon name="back" size={20} />
    </button>
  );
}
