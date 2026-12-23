import type { Metadata, Viewport } from "next";
import { Outfit } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "Goodminton | Pengelolaan Liga Badminton",
  description:
    "Aplikasi pengelolaan liga badminton dengan jadwal otomatis, skor real-time, dan klasemen instan.",
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`dark ${outfit.variable}`}>
      <body className="font-sans bg-black text-white antialiased min-h-screen selection:bg-[#5CD669]/30 selection:text-white">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
