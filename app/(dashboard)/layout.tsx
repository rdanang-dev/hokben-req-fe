"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileCheck2, LogOut, ScrollText, ShieldCheck } from "lucide-react";
import { logout } from "../lib/api";
import { useAuth } from "../lib/auth-context";
import { Button } from "../components/button";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, hasPermission } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/transactions" className="flex items-center gap-2 font-bold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <span className="text-sm sm:text-base">HokBen Tx & Audit</span>
            </Link>

            <nav className="flex items-center gap-1">
              <Link
                href="/transactions"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  pathname.startsWith("/transactions")
                    ? "bg-rose-50 text-rose-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <FileCheck2 className="h-3.5 w-3.5" />
                Transactions
              </Link>

              {hasPermission("audit.read") && (
                <Link
                  href="/audit-logs"
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                    pathname.startsWith("/audit-logs")
                      ? "bg-rose-50 text-rose-700"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <ScrollText className="h-3.5 w-3.5" />
                  Audit Logs
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-slate-900">{user.full_name}</p>
                <p className="text-[11px] text-slate-500">
                  {user.email} · {(user.roles ?? []).join(", ")}
                </p>
              </div>
            )}
            <Button variant="secondary" size="sm" onClick={() => logout()}>
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}
