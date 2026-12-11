"use client";

import { useSyncExternalStore } from "react";
import Icon from "@/components/Icon";

const KEY = "hitofumi-theme";

type Theme = "light" | "dark";

function currentTheme(): Theme {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "light" || attr === "dark") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** <html data-theme> と OS の設定の両方を見張る（ヘッダーとフッターのボタンが常に揃う） */
function subscribe(onChange: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", onChange);
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    mq.removeEventListener("change", onChange);
    mo.disconnect();
  };
}

/** 白と黒の切り替え。選んだ方を保存し、以後は OS の設定より優先する */
export default function ThemeToggle({ withLabel = false }: { withLabel?: boolean }) {
  // サーバーでは決められないので null（月を出しておく）
  const theme = useSyncExternalStore<Theme | null>(subscribe, currentTheme, () => null);

  const toggle = () => {
    const next: Theme = currentTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(KEY, next);
    } catch {}
  };

  const label = theme === "dark" ? "白い画面にする" : "黒い画面にする";

  if (withLabel) {
    return (
      <button type="button" onClick={toggle} className="btn btn-quiet btn-sm" aria-label={label}>
        <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
        {theme === "dark" ? "白い画面" : "黒い画面"}
      </button>
    );
  }

  return (
    <button type="button" onClick={toggle} className="icon-btn" aria-label={label} title={label}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={19} />
    </button>
  );
}
