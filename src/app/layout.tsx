import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppProviders } from "@/components/providers/app-providers";
import { APP } from "@/config/app";
import "./globals.css";
import "../assets/fonts/inter-subsets.css";

// Every rendered document receives the fresh CSP nonce supplied by proxy.ts.
export const dynamic = 'force-dynamic';

const inter = localFont({
  src: "../assets/fonts/inter-latin.woff2",
  weight: "100 900",
  style: "normal",
  fallback: ["Inter", "Inter Fallback"],
  adjustFontFallback: false,
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: APP.name,
    template: `%s · ${APP.name}`,
  },
  description: APP.description,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#2A6F6B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      {/* Extensions inject attributes onto <body> before hydration. */}
      <body className="min-h-dvh bg-background font-sans antialiased overflow-x-hidden" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
