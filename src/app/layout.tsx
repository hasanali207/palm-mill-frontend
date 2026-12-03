import { LanguageProvider } from "@/components/Homepages/LanguageProvider";
import Providers from "@/providers/Providers";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// ==========================================================
// SITE — change these two in .env, not here
//   NEXT_PUBLIC_MILL_NAME=Gilbrice Palm Oil Mill
//   NEXT_PUBLIC_SITE_URL=https://mill.your-domain.com
// ==========================================================
const MILL_NAME = process.env.NEXT_PUBLIC_MILL_NAME || "Gilbrice Palm Oil Mill";
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://mill.your-domain.com";

const TITLE = `${MILL_NAME} | Crude Palm Oil & Fresh Fruit Buying in Cameroon`;
const DESCRIPTION = `${MILL_NAME} buys fresh fruit bunches from local farmers and produces crude palm oil, palm kernels and by-products in Cameroon. Open weighing, receipts by WhatsApp or SMS, payment by cash, mobile money or bank.`;

export const metadata: Metadata = {
  title: {
    default: TITLE,
    template: `%s | ${MILL_NAME}`,
  },

  description: DESCRIPTION,

  applicationName: MILL_NAME,

  keywords: [
    MILL_NAME,
    "palm oil mill Cameroon",
    "crude palm oil",
    "CPO Cameroon",
    "huile de palme brute",
    "huilerie Cameroun",
    "fresh fruit bunches",
    "FFB price",
    "prix des régimes",
    "palm kernels",
    "palmistes",
    "palm oil drums",
    "palm oil supplier Cameroon",
  ],

  authors: [{ name: MILL_NAME }],
  creator: MILL_NAME,
  publisher: MILL_NAME,

  metadataBase: new URL(SITE_URL),

  alternates: {
    canonical: "/",
  },

  openGraph: {
    title: TITLE,
    description:
      "Fresh fruit bought from local farmers, pressed the same day into crude palm oil and kernels. Ask for a price by WhatsApp.",
    url: SITE_URL,
    siteName: MILL_NAME,
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: `${MILL_NAME} — the mill and its oil tanks beside the palm plantation`,
      },
    ],
    locale: "en_US",
    alternateLocale: ["fr_FR"],
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: `${MILL_NAME} | Crude Palm Oil in Cameroon`,
    description:
      "Crude palm oil, palm kernels and fresh fruit buying in Cameroon. Contact us by WhatsApp for prices.",
    images: ["/og-image.jpg"],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
};

// phone address bar matches the light sage header
export const viewport: Viewport = {
  themeColor: "#EAF1F1",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.className} ${geistMono.variable} antialiased transition-colors duration-300`}
      >
        <Providers>
          <LanguageProvider>{children}</LanguageProvider>
        </Providers>
      </body>
    </html>
  );
}
