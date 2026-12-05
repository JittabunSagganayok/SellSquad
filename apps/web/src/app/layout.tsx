import type { Metadata } from "next";
import {
  Noto_Sans_Thai,
  Plus_Jakarta_Sans,
  Prompt,
} from "next/font/google";
import "./globals.css";

const prompt = Prompt({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-prompt",
  display: "swap",
});

const notoThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-thai",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Social Detective — นักสืบ AI ส่องหาลูกค้าพร้อมซื้อและปิดการขาย 24 ชม.",
  description:
    "Social Detective นักสืบโซเชียล AI กวาดโพสต์คนหาซื้อสินค้า แจ้งเตือนเข้า LINE ทันที ส่ง Inbox Auto ปิดการขาย 24 ชม. และสร้างคลิปรีวิวสินค้า AI",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="th"
      className={`${prompt.variable} ${notoThai.variable} ${jakarta.variable}`}
    >
      <body className="min-h-screen bg-white text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
        {children}
      </body>
    </html>
  );
}
