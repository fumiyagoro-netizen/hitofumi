import type { Metadata, Viewport } from "next";
import { Shippori_Mincho, Zen_Kaku_Gothic_New, Klee_One, Zen_Maru_Gothic, M_PLUS_Rounded_1c, Murecho } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { UserDataProvider } from "@/contexts/UserDataContext";
import InstallPrompt from "@/components/InstallPrompt";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import { ToastProvider } from "@/components/Toast";
import BottomNav from "@/components/BottomNav";

const mincho = Shippori_Mincho({
  weight: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
  variable: "--font-mincho",
  display: "swap",
});

const gothic = Zen_Kaku_Gothic_New({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-gothic",
  display: "swap",
});

const klee = Klee_One({
  weight: ["400", "600"],
  subsets: ["latin"],
  variable: "--font-klee",
  display: "swap",
});

const zenMaru = Zen_Maru_Gothic({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-zen-maru",
  display: "swap",
});

const mplusRounded = M_PLUS_Rounded_1c({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-mplus-rounded",
  display: "swap",
});

const murecho = Murecho({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-murecho",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://hitofumi.jp"),
  title: {
    default: "ひとふみ — 一文から始まる読書体験",
    template: "%s | ひとふみ",
  },
  description:
    "名作文学の心に刺さる一文（ひとふみ）から始まる、新しい読書体験。太宰治・夏目漱石・芥川龍之介など80以上の名作を、あらすじ・名言・全文つきで無料で読める。",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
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
  alternates: {
    canonical: "https://hitofumi.jp",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0B0B0D",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className={`${mincho.variable} ${gothic.variable} ${klee.variable} ${zenMaru.variable} ${mplusRounded.variable} ${murecho.variable}`}>
      <head>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-2TMYZ0X95P"
          strategy="afterInteractive"
        />
        <Script id="gtag-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('consent', 'default', {
              analytics_storage: 'granted'
            });
            gtag('config', 'G-2TMYZ0X95P');
          `}
        </Script>
      </head>
      <body>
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
