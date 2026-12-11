"use client";

import { useEffect } from "react";

/**
 * 保存された白・黒の選択を <html data-theme> に戻す。
 * 通常は <head> のスクリプトが描画前に付けるが、拡張機能などで画面の描き直しが起きると
 * React が <html> の属性を消すことがあるため、表示後にもう一度だけ確かめる。
 */
export default function ThemeSync() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem("hitofumi-theme");
      const root = document.documentElement;
      if ((saved === "light" || saved === "dark") && root.getAttribute("data-theme") !== saved) {
        root.setAttribute("data-theme", saved);
      }
    } catch {
      // 保存領域が使えない環境では OS の設定に従う
    }
  }, []);
  return null;
}
