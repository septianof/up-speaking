import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Up Speaking Placement Test",
  description: "Sistem Informasi Placement Test Berbasis Web - Up Speaking Learning Centre",
  icons: {
    icon: "/images/logo_transparent.png",
    shortcut: "/images/logo_transparent.png",
    apple: "/images/logo_transparent.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="scroll-smooth">
      <body className="min-h-screen bg-surface-bg text-text-primary antialiased selection:bg-primary-100 selection:text-primary-700">
        {children}
      </body>
    </html>
  );
}
