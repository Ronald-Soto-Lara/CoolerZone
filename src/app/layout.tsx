import type { Metadata } from "next";
import { GoogleTagManager } from "@next/third-parties/google";
import { Geist, Geist_Mono } from "next/font/google";
import { RouteAnalyticsTracker } from "@/components/analytics";
import { TawkChat } from "@/components/tawk-chat";
import { siteConfig } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: "Coolers para celular en Bolivia | CoolerZone",
  description:
    "Encuentra coolers para celular y accesorios gaming en Bolivia. Compara modelos y consulta disponibilidad y envíos con CoolerZone.",
  keywords: [
    "coolers para celular en Bolivia",
    "cooler gamer para celular",
    "ventilador para celular",
    "accesorios gaming Bolivia",
    "CoolerZone",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Coolers para celular en Bolivia | CoolerZone",
    description:
      "Encuentra coolers para celular y accesorios gaming en Bolivia. Compara modelos y consulta disponibilidad y envíos con CoolerZone.",
    url: siteConfig.url,
    siteName: siteConfig.name,
    locale: "es_BO",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Coolers para celular en Bolivia | CoolerZone",
    description:
      "Coolers para celular y accesorios gaming. Consulta modelos, disponibilidad y envíos en Bolivia.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const gtmId = process.env.NEXT_PUBLIC_GTM_ID || "GTM-W2NZL9K7";

  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        {children}
        <RouteAnalyticsTracker />
        <GoogleTagManager gtmId={gtmId} />
        <TawkChat />
      </body>
    </html>
  );
}
