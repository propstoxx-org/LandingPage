import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FavouritesProvider from "./context/FavouritesContext";
import { getPublicAssetPath } from "./lib/publicAssetPath";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://indreshyadav003.github.io"
    : "http://localhost:3000");

const LOGO = getPublicAssetPath("/images/Propstoxx-logo.png");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Propstoxx | Find Dream Projects",
    template: "%s | Propstoxx",
  },
  description: "Find Dream Projects with Propstoxx",
  icons: {
    icon: LOGO,
    shortcut: LOGO,
    apple: LOGO,
  },
  openGraph: {
    title: "Propstoxx | Find Dream Projects",
    description: "Find Dream Projects with Propstoxx",
    url: "/",
    siteName: "Propstoxx",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: LOGO,
        width: 700,
        height: 700,
        alt: "Propstoxx Logo",
      },
    ],
  },
  twitter: {
    card: "summary", // use "summary_large_image" only with a 1200x630 image
    title: "Propstoxx | Find Dream Projects",
    description: "Find Dream Projects with Propstoxx",
    images: [LOGO],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <FavouritesProvider>
          <Navbar />
          <div className="site-main">{children}</div>
          <Footer />
        </FavouritesProvider>
      </body>
    </html>
  );
}