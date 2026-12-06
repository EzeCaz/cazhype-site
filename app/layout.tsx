import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CazHype",
  description: "AI-native programmatic ads platform for gamers",
  robots: { index: true, follow: true },
  icons: {
    icon: "/assets/favicon.png",
    shortcut: "/assets/favicon.png",
    apple: "/assets/favicon.png",
  },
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
