import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Montserrat } from "next/font/google";
import "./globals.css";

const body = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

const brand = Montserrat({
  variable: "--font-brand",
  subsets: ["latin"],
  weight: ["700", "800"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "TumpangParcel @ Kolej",
  description:
    "Lazy to collect your parcel? Tumpang a blockmate. Student-run parcel pickups at the kolej Bilik Parcel.",
  manifest: "/manifest.json",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0F766E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${brand.variable} h-full antialiased`}>
      <body className="min-h-dvh bg-[#FAF7F2] font-sans text-[#1F2937]">
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-8">
          {children}
        </div>
      </body>
    </html>
  );
}
