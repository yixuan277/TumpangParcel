import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Montserrat } from "next/font/google";
import "./globals.css";
import { PushAutoResubscribe } from "@/components/push-auto-resubscribe";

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
      <body className="app-bg min-h-dvh font-sans text-[#0F2A2A]">
        {/* Silent push recovery for signed-in users (never prompts) */}
        <PushAutoResubscribe />
        {/* Phone column: full-width on mobile; centred rounded card on desktop */}
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 pb-8 md:max-w-[440px] md:min-h-[812px] md:my-8 md:rounded-[32px] md:shadow-[0_24px_60px_rgba(15,42,42,0.18)] md:bg-[#F7FAF9] md:overflow-hidden">
          {children}
        </div>
      </body>
    </html>
  );
}
