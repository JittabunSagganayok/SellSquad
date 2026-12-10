import { Analytics } from "@/components/Analytics";
import { LocaleProvider } from "@/components/LocaleProvider";
import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";
import type { Metadata } from "next";
import {
  Noto_Sans_Thai,
  Plus_Jakarta_Sans,
  Prompt,
} from "next/font/google";
import { cookies } from "next/headers";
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

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const locale = normalizeLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value);

  if (locale === "en") {
    return {
      title: "SellScout — AI Social Lead Finder for Facebook Groups",
      description:
        "Find real buyers actively looking for your product in public Facebook groups, get instant alerts, and generate natural replies.",
    };
  }

  return {
    title: "SellScout — นักสืบโซเชียล AI ส่องหาลูกค้าพร้อมซื้อและปิดการขาย 24 ชม.",
    description:
      "SellScout นักสืบโซเชียล AI กวาดโพสต์คนหาซื้อสินค้า แจ้งเตือนเข้า LINE ทันที ส่ง Inbox Auto ปิดการขาย 24 ชม. และสร้างคลิปรีวิวสินค้า AI",
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const initialLocale = normalizeLocale(
    cookieStore.get(LOCALE_COOKIE_NAME)?.value,
  );

  return (
    <html
      lang={initialLocale}
      className={`${prompt.variable} ${notoThai.variable} ${jakarta.variable}`}
    >
      <body className="min-h-screen bg-white text-slate-900 antialiased selection:bg-sky-100 selection:text-sky-900">
        <LocaleProvider initialLocale={initialLocale}>
          {children}
        </LocaleProvider>
        <Analytics />
      </body>
    </html>
  );
}
