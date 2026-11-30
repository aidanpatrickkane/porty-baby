import type { Metadata } from "next";
import { Geist, Geist_Mono, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import SiteChrome from "./components/SiteChrome";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Aidan Kane",
  description: "Welcome to my online portfolio!",
  metadataBase: new URL("https://aidanpkane.com"),
  openGraph: {
    title: "Aidan Kane",
    description: "Welcome to my online portfolio!",
    url: "https://aidanpkane.com",
    siteName: "Aidan Kane",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aidan Kane",
    description: "Welcome to my online portfolio!",
    images: ["/headshot.png"],
  },
  icons: {
    icon: [
      { url: "/a-logo-light-mode.png", media: "(prefers-color-scheme: light)" },
      { url: "/a-logo-dark-mode.png", media: "(prefers-color-scheme: dark)" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SiteChrome />
        {children}
      </body>
    </html>
  );
}
