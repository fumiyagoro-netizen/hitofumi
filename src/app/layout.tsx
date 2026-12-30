import type { Metadata, Viewport } from "next";
import { Shippori_Mincho, Zen_Kaku_Gothic_New, Geist } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { UserDataProvider } from "@/contexts/UserDataContext";
import InstallPrompt from "@/components/InstallPrompt";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import { ToastProvider } from "@/components/Toast";
import BottomNav from "@/components/BottomNav";
import ThemeSync from "@/components/ThemeSync";

/*
 * 和文の書体は preload: false にする。Google の和文は、太さごとに約120個の部品（使う字の組ごと）に分かれている。
 * preload を付けると、next/font が2つ目以降の太さの部品を全部「先に読む」にしてしまい、どのページでも
 * 844個・19.5MB を読んでいた（2026-12-29 に気づいた）。付けなければ、そのページで使う字の部品だけを読む。
 */

/** 一文・題名・本文 */
const mincho = Shippori_Mincho({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--ff-mincho",
  display: "swap",
  preload: false,
});

/** UI・見出し（和文） */
const gothic = Zen_Kaku_Gothic_New({
  weight: ["400", "500", "700", "900"],
  subsets: ["latin"],
  variable: "--ff-gothic",
  display: "swap",
  preload: false,
});

/** 欧文・数字 */
const latin = Geist({
  subsets: ["latin"],
  variable: "--ff-latin",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://hitofumi.jp"),
  title: {
    default: "ひとふみ — 一文から始まる読書体験",
    template: "%s | ひとふみ",
  },
  description:
    "名作文学の名言・格言・名文から始まる、新しい読書体験。太宰治・夏目漱石・芥川龍之介などの名作を、名言集・あらすじ・全文つきで無料で読める。",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/brand/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ひとふみ",
  },
  verification: {
    google: "R10K5g__Vp2rsWW3pkkEHHdsczBubLagA5JHN7cLklo",
  },
  openGraph: {
    type: "website",
    siteName: "ひとふみ",
    locale: "ja_JP",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // これがないと env(safe-area-inset-*) がいつも 0 になり、ホーム画面から開いた iPhone で、下のナビが画面の下の横棒に重なる
  // あると、昔のアイコンから開いた画面は時計の後ろまで広がるので、上の帯は --safe-top（globals.css）の分を空ける
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0e" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className={`${mincho.variable} ${gothic.variable} ${latin.variable}`} suppressHydrationWarning>
      <head>
        {/* テーマ（白/黒）: 保存された選択を描画前に反映。未選択なら OS に従う。
            読むページでは、栞や縦読みの設定がある人にだけ印を付ける（設定を当てるまで本文を隠す） */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;var t=localStorage.getItem('hitofumi-theme');if(t==='light'||t==='dark'){d.setAttribute('data-theme',t);}var h=localStorage.getItem('hitofumi:history'),f=localStorage.getItem('hitofumi:favorites');if((h&&h.length>2)||(f&&f.length>2)){d.setAttribute('data-returning','');}var m=location.pathname.match(/^\\/work\\/([^/]+)\\/read/);if(m){var k='"workId":"'+m[1]+'"',s=localStorage.getItem('hitofumi:shiori')||'',p=localStorage.getItem('hitofumi:readingProgress')||'';if(s.indexOf(k)>=0||p.indexOf(k)>=0||localStorage.getItem('hitofumi:reader-font-size')){d.setAttribute('data-resuming','');}}}catch(e){}})();`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
// Force clear old Service Worker caches on version mismatch
(function() {
  var SW_VERSION = 'v9';
  var KEY = 'hitofumi-sw-version';
  try {
    var stored = localStorage.getItem(KEY);
    if (stored !== SW_VERSION && 'serviceWorker' in navigator) {
      localStorage.setItem(KEY, SW_VERSION);
      // Unregister all SWs and clear all caches
      navigator.serviceWorker.getRegistrations().then(function(regs) {
        var hadSW = regs.length > 0;
        regs.forEach(function(r) { r.unregister(); });
        if ('caches' in window) {
          caches.keys().then(function(names) {
            names.forEach(function(n) { caches.delete(n); });
            // Only reload if there was an old SW (not first visit)
            if (hadSW) {
              window.location.reload();
            }
          });
        } else if (hadSW) {
          window.location.reload();
        }
      });
    }
  } catch(e) {}
})();
`,
          }}
        />
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-FNDVVDENNH"
          strategy="afterInteractive"
        />
        <Script id="gtag-init" strategy="afterInteractive">
          {`
            // 手元での試し読みは数えない
            if (location.hostname === 'localhost') window['ga-disable-G-FNDVVDENNH'] = true;
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('consent', 'default', {
              analytics_storage: 'granted'
            });
            gtag('config', 'G-FNDVVDENNH');
          `}
        </Script>
      </head>
      <body>
        <ThemeSync />
        <UserDataProvider>
          <ToastProvider>
            {children}
            <BottomNav />
            <InstallPrompt />
            <ServiceWorkerRegistration />
          </ToastProvider>
        </UserDataProvider>
      </body>
    </html>
  );
}
