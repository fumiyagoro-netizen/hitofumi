import type { Metadata } from "next";
import TransferView from "./TransferView";

/** 端末に残した自分の記録を扱うページなので、検索には出さない */
export const metadata: Metadata = {
  title: "記録を移す",
  robots: { index: false, follow: true },
};

export default function TransferPage() {
  return <TransferView />;
}
