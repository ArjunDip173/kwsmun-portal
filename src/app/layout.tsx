import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APP_LONG_NAME, APP_NAME } from "@/lib/constants";

// Every page is rendered per request so its scripts carry that request's nonce.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: `${APP_NAME} · ${APP_LONG_NAME}`,
    template: `%s · ${APP_NAME}`,
  },
  description:
    "Official delegate portal, gate passes, meal vouchers and event operations for KWSMUN 7.0 — December 18–20, 2026.",
  applicationName: APP_NAME,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090A0D",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-base text-primary antialiased">
        {children}
      </body>
    </html>
  );
}
