"use client";

import Icon from "@/components/Icon";
import { useToast } from "@/components/Toast";

interface Props {
  /** 共有先に渡す題（共有シートの見出しなど） */
  title: string;
  /** 共有先に渡す文 */
  text: string;
}

/**
 * いま開いているページを共有するボタン。
 * 共有シートがある端末（iPhone など）ではそれを開き、ないときはリンクをコピーする。
 */
export default function ShareButton({ title, text }: Props) {
  const toast = useToast();

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        // 共有シートを閉じただけなら何もしない
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.show("リンクをコピーしました");
    } catch {
      toast.show("リンクをコピーできませんでした");
    }
  };

  return (
    <button type="button" onClick={share} className="icon-btn" aria-label="このページをシェアする">
      <Icon name="share" size={21} />
    </button>
  );
}
