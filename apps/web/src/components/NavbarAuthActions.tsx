"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

export function NavbarAuthActions() {
  const [memberName, setMemberName] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/member/session")
      .then((r) => r.json())
      .then((data: { authenticated?: boolean; member?: { name?: string } }) => {
        if (data.authenticated && data.member?.name) {
          setMemberName(data.member.name);
        }
      })
      .catch(() => {});
  }, []);

  if (memberName) {
    return (
      <div className="flex items-center gap-3">
        <span className="hidden text-xs font-semibold text-slate-600 sm:inline-block">
          สวัสดี, <strong className="text-slate-900">{memberName}</strong>
        </span>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
        >
          เข้าสู่ Dashboard
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/login"
        className="hidden text-sm font-medium text-slate-700 hover:text-slate-900 sm:inline-block"
      >
        เข้าสู่ระบบ
      </Link>
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:brightness-105"
      >
        เริ่มใช้งานฟรี
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
