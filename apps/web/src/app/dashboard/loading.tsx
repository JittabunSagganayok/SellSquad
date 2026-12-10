"use client";

import { useLocale } from "@/components/LocaleProvider";
import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  const { locale } = useLocale();
  const isEn = locale === "en";

  return (
    <div className="mx-auto flex min-h-[50vh] max-w-4xl flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 text-sky-600 shadow-xs">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <p className="text-sm font-bold text-slate-700">
        {isEn ? "Loading workspace..." : "กำลังโหลดข้อมูล..."}
      </p>
      <p className="text-xs text-slate-400">
        {isEn ? "Just a moment" : "รอสักครู่นะครับ"}
      </p>
    </div>
  );
}
