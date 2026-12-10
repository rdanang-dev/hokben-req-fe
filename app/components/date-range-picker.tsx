"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar, X } from "lucide-react";

interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  onChange: (startDate: string, endDate: string) => void;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const applyPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    onChange(toISODate(start), toISODate(end));
    setOpen(false);
  };

  const hasValue = Boolean(startDate || endDate);
  const label =
    startDate && endDate
      ? `${startDate} – ${endDate}`
      : startDate
        ? `From ${startDate}`
        : endDate
          ? `Until ${endDate}`
          : "Date Range";

  return (
    <div ref={containerRef} className="relative">
      <div className="inline-flex items-center">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`inline-flex h-9 items-center gap-2 rounded-md border px-2.5 text-xs transition-colors cursor-pointer ${
            hasValue
              ? "border-rose-300 bg-rose-50 text-rose-800 font-medium"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>{label}</span>
          {hasValue && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date range"
              onClick={(e) => {
                e.stopPropagation();
                onChange("", "");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  onChange("", "");
                }
              }}
              className="ml-0.5 rounded p-0.5 hover:bg-rose-200/60"
            >
              <X className="h-3 w-3" />
            </span>
          )}
        </button>
      </div>

      {open && (
        <div className="absolute left-0 z-40 mt-1.5 w-72 rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {[
              { text: "Today", days: 0 },
              { text: "7D", days: 7 },
              { text: "30D", days: 30 },
              { text: "1Y", days: 365 },
            ].map((p) => (
              <button
                key={p.text}
                type="button"
                onClick={() => applyPreset(p.days)}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {p.text}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="mb-1 block text-[11px] text-slate-500">
                From
              </label>
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => onChange(e.target.value, endDate)}
                className="h-8 w-full rounded border border-slate-300 px-1.5 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-500">To</label>
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => onChange(startDate, e.target.value)}
                className="h-8 w-full rounded border border-slate-300 px-1.5 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => {
                onChange("", "");
                setOpen(false);
              }}
              className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
