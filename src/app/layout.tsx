import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/StoreProvider";
import { Header } from "@/components/Header";
import { CartDrawer } from "@/components/CartDrawer";
import { Footer } from "@/components/Footer";
import { CompareFloatingBar } from "@/components/CompareFloatingBar";
import { MobileBottomNav } from "@/components/MobileBottomNav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "দরকার (DORKAR) – Premium Online Superstore Bangladesh",
  description:
    "Shop fresh groceries, fruits, vegetables, fish, meat, dairy, baby care, electronics & daily essentials online at দরকার (DORKAR).",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${notoBengali.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#171717] pb-16 md:pb-0 print:pb-0 print:bg-white">
        <StoreProvider>
          <div className="print:hidden">
            <Header />
            <CartDrawer />
          </div>
          <main className="flex-1 print:flex-none">{children}</main>
          <div className="print:hidden">
            <CompareFloatingBar />
            <Footer />
            <MobileBottomNav />
          </div>
        </StoreProvider>
      </body>
    </html>
  );
}
