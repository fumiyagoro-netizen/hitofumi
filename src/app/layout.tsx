import type { Metadata, Viewport } from "next";
import { Shippori_Mincho, Zen_Kaku_Gothic_New } from "next/font/google";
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

export const metadata: Metadata = {
  metadataBase: new URL("https://hitofumi.jp"),
  title: {
    default: "ひとふみ — 一文から始まる読書体験",
    template: "%s | ひとふみ",
  },
  description:
    "名作文学の心に刺さる一文（ひとふみ）から始まる、新しい読書体験。太宰治・夏目漱石・芥川龍之介など80以上の名作を、あらすじ・名言・全文つきで無料で読める。",
  manifest: "/manifest.json",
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
    <html lang="ja" className={`${mincho.variable} ${gothic.variable}`}>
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
