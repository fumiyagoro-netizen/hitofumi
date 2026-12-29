"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import DetailHeader from "@/components/DetailHeader";
import Icon from "@/components/Icon";
import { useUserData } from "@/contexts/UserDataContext";
import { describeRecords, exportRecords, importRecords, parseRecords, type Records } from "@/lib/records";
import { dismissInstallPrompt, isIos } from "@/components/InstallPrompt";
import { notifyShiori } from "@/lib/storage";

const FIELD =
  "block w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3.5 text-[16px] leading-[1.7] outline-none placeholder:text-mute focus:border-ink";

const noSubscribe = () => () => {};

/** iPhone のホーム画面に追加したひとふみで開いているか（Safari とは記録が別で、まず Safari でコピーしてもらう） */
function useInIosApp(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => window.matchMedia("(display-mode: standalone)").matches && isIos(),
    () => false,
  );
}

/**
 * 栞・付箋・お気に入りなどを、ほかのブラウザや端末のひとふみへ移す。
 * 記録はサーバーに置いていないので、文字にしてコピーし、移す先で貼り付けてもらう。
 */
export default function TransferView() {
  const inApp = useInIosApp();

  return (
    <div className="min-h-dvh pb-nav">
      <DetailHeader backHref="/stats" />

      <div className="wrap pb-10 pt-6 lg:pb-14 lg:pt-14">
        <h1 className="text-[32px] font-black leading-[1.3] tracking-[0.02em] lg:text-[48px]">記録を移す</h1>
        <p className="mt-3 max-w-[560px] text-[15px] leading-[1.9]">
          {inApp
            ? "Safariで付けた栞、付箋、お気に入り、本棚、履歴を、ここに移せます。"
            : "ここにある栞、付箋、お気に入り、本棚、履歴を、ホーム画面に追加したひとふみや、ほかの端末のひとふみへ移せます。"}
        </p>
      </div>

      <div className="wrap grid grid-cols-1 gap-14 lg:grid-cols-2 lg:gap-x-16">
        {inApp ? (
          <>
            <section>
              <StepHead number={1} title="Safariで、コピーする">
                Safariでひとふみ（hitofumi.jp）を開きます。最初のページをいちばん下まで送って「読書の記録」へ進み、「記録を移す」、「記録をコピーする」の順に押してください。
              </StepHead>
            </section>
            <PasteStep number={2} title="ここに、貼り付ける" inApp>
              コピーできたら、このページに戻って貼り付けます。「ペースト」と出たら、それも押してください。
            </PasteStep>
            <CopyStep title="ここの記録を、ほかの端末へ移すとき" inApp />
          </>
        ) : (
          <>
            <CopyStep number={1} title="ここの記録を、コピーする" />
            <PasteStep number={2} title="移す先のひとふみで、貼り付ける">
              コピーしたら、移す先のひとふみを開き、同じ「記録を移す」のページで貼り付けます。「ペースト」と出たら、それも押してください。
            </PasteStep>
          </>
        )}
      </div>
    </div>
  );
}

function StepHead({ number, title, children }: { number?: number; title: string; children: ReactNode }) {
  return (
    <div className="border-t border-ink pt-4">
      <h2 className="flex items-baseline gap-3 text-[18px] font-black leading-[1.5] lg:text-[22px]">
        {number && <span className="num">{number}</span>}
        {title}
      </h2>
      <p className="mt-2 text-[14px] leading-[1.9] text-mute">{children}</p>
    </div>
  );
}

/** 記録のあるほう: 記録を文字にしてコピーする */
function CopyStep({ number, title, inApp = false }: { number?: number; title: string; inApp?: boolean }) {
  const { isLoaded, favorites, history, readWorks, bookmarks, bookshelf } = useUserData();
  const [copied, setCopied] = useState(false);
  /** コピーのボタンが使えないブラウザで、手で選んでもらう文字 */
  const [manual, setManual] = useState<string | null>(null);
  const isEmpty = isLoaded && [favorites, history, readWorks, bookmarks, bookshelf].every((l) => l.length === 0);

  const copy = async () => {
    const text = exportRecords();
    try {
      await navigator.clipboard.writeText(text);
      setManual(null);
      setCopied(true);
    } catch {
      setCopied(false);
      setManual(text);
    }
  };

  return (
    <section>
      <StepHead number={number} title={title}>
        付箋に書いたメモも入ります。コピーした文字は、人に送らないでください。
      </StepHead>
      {isEmpty ? (
        <p className="mt-6 text-[14px] leading-[1.9]">ここには、まだ記録がありません。</p>
      ) : (
        <button type="button" onClick={copy} disabled={!isLoaded} className={`btn mt-6 ${inApp ? "btn-line" : "btn-solid"}`}>
          記録をコピーする
        </button>
      )}
      <div role="status">
        {copied && (
          <p className="mt-5 flex gap-2 text-[14px] leading-[1.9]">
            <Icon name="check" size={18} strokeWidth={2} className="mt-1 shrink-0" />
            <span>
              コピーしました。次に、移す先のひとふみを開いてください。最初のページをいちばん下まで送ると「読書の記録」があります。そこから「記録を移す」へ進んで、貼り付けます。
            </span>
          </p>
        )}
        {manual && (
          <div className="mt-5">
            <p className="text-[14px] leading-[1.9]">コピーできませんでした。下の文字を全部選んで、コピーしてください。</p>
            <textarea
              readOnly
              rows={4}
              value={manual}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="記録の文字"
              className={`${FIELD} mt-3 break-all`}
            />
          </div>
        )}
      </div>
    </section>
  );
}

/** 移す先: 貼り付けて、中身を見てから入れる */
function PasteStep({ number, title, inApp = false, children }: { number: number; title: string; inApp?: boolean; children: ReactNode }) {
  const { reload } = useUserData();
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState("");
  const [records, setRecords] = useState<Records | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isAdded, setIsAdded] = useState(false);

  const take = (text: string) => {
    const found = parseRecords(text);
    setRecords(found);
    setDraft(found ? "" : text);
    setNotice(
      found || !text.trim() ? null : "ひとふみの記録ではないか、途中で切れています。もう一度コピーして、全部を貼り付けてください。",
    );
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      take(text);
      if (!text.trim()) {
        setNotice(`コピーした記録がありません。先に、${inApp ? "Safari" : "記録のあるほうのひとふみ"}で「記録をコピーする」を押してください。`);
      }
    } catch {
      setNotice("上の枠に、ペーストしてください。スマートフォンでは、枠を長押しすると「ペースト」が出ます。");
      field.current?.focus();
    }
  };

  const add = () => {
    if (!records) return;
    const result = importRecords(records);
    if (result === "failed") {
      setNotice("入れられませんでした。この端末の空きが足りないようです。もとの記録はそのまま残っています。");
      return;
    }
    setRecords(null);
    if (result === "same") {
      // 移す先ではなく、コピーしたのと同じ所で貼り付けたときも、ここに来る
      setNotice(
        inApp
          ? "この記録は、もう全部ここに入っています。Safariの記録を入れるには、先にSafariでコピーしてください。"
          : "この記録は、もう全部ここに入っています。ほかへ移すときは、移す先のひとふみで貼り付けてください。",
      );
      return;
    }
    setNotice(null);
    setIsAdded(true);
    dismissInstallPrompt("move");
    reload();
    notifyShiori();
  };

  const counts = records ? describeRecords(records) : [];

  return (
    <section>
      <StepHead number={number} title={title}>
        {children}
        もとからある記録は消えません。履歴は、合わせて新しい200件までです。
      </StepHead>

      {records ? (
        <div className="mt-6">
          {counts.length > 0 ? (
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
              {counts.map((c) => (
                <li key={c.label}>
                  {c.label}
                  <span className="num ml-1.5 text-[20px] font-medium">{c.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] leading-[1.9]">中身は空でした。記録のあるほうで、もう一度コピーしてください。</p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {counts.length > 0 && (
              <button type="button" onClick={add} className="btn btn-solid">
                ここに入れる
              </button>
            )}
            <button type="button" onClick={() => setRecords(null)} className="btn btn-line">
              やめる
            </button>
          </div>
        </div>
      ) : isAdded ? null : (
        <div className="mt-6">
          <textarea
            ref={field}
            rows={2}
            value={draft}
            onChange={(e) => take(e.target.value)}
            aria-label="コピーした記録"
            placeholder="コピーした記録をここに"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            className={`${FIELD} break-all`}
          />
          <button type="button" onClick={paste} className={`btn mt-4 ${inApp ? "btn-solid" : "btn-line"}`}>
            貼り付ける
          </button>
        </div>
      )}

      <div role="status">
        {notice && <p className="mt-4 text-[14px] leading-[1.9]">{notice}</p>}
        {isAdded && (
          <div className="mt-6">
            <p className="flex gap-2 text-[16px] font-bold leading-[1.7]">
              <Icon name="check" size={20} strokeWidth={2} className="mt-1 shrink-0" />
              記録を入れました
            </p>
            <Link href="/stats" className="btn btn-line mt-5">
              読書の記録を見る
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
