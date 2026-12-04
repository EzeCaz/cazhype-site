import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CazHype Admin",
  description: "CazHype admin console",
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  );
}
