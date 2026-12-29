/** 一文を読み込んでいるあいだと、読み込めなかったときの表示 */
export default function FeedStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  if (!failed) {
    return (
      <p className="late-in border-t border-line py-10 text-[14px] text-mute" role="status">
        読み込んでいます
      </p>
    );
  }
  return (
    <div className="border-t border-line py-10" role="alert">
      <p className="text-[15px] leading-[1.9]">読み込めませんでした。電波のよい所で、もう一度お試しください。</p>
      <button type="button" onClick={onRetry} className="btn btn-quiet btn-sm mt-5">
        もう一度読み込む
      </button>
    </div>
  );
}
