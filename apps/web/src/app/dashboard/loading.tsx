import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-4xl flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 text-sky-600 shadow-xs">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <p className="text-sm font-bold text-slate-700">กำลังโหลดข้อมูล...</p>
      <p className="text-xs text-slate-400">รอสักครู่นะครับ</p>
    </div>
  );
}
