import { Klee_One, Zen_Maru_Gothic, M_PLUS_Rounded_1c, Murecho } from "next/font/google";

// フォント比較ページだけで使う書体（サイト全体では読み込まない）
const klee = Klee_One({ weight: ["400", "600"], subsets: ["latin"], variable: "--font-klee", display: "swap", preload: false });
const zenMaru = Zen_Maru_Gothic({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--font-zen-maru", display: "swap", preload: false });
const mplusRounded = M_PLUS_Rounded_1c({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--font-mplus-rounded", display: "swap", preload: false });
const murecho = Murecho({ weight: ["400", "500", "700"], subsets: ["latin"], variable: "--font-murecho", display: "swap", preload: false });

export default function FontTestLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${klee.variable} ${zenMaru.variable} ${mplusRounded.variable} ${murecho.variable}`}>
      {children}
    </div>
  );
}
