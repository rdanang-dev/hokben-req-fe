"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, ChevronDown, X } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  options: SelectOption[];
  value: string;
  selectedLabel?: string;
  onChange: (value: string, label?: string) => void;
  onSearchChange?: (search: string) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  placeholder?: string;
}

/** Searchable autocomplete dropdown with optional infinite scroll (per 10 items). */
export function SearchableSelect({
  options,
  value,
  selectedLabel,
  onChange,
  onSearchChange,
  onLoadMore,
  hasMore,
  isLoadingMore,
  placeholder = "All Tenants",
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (!onSearchChange) return;
    const timer = setTimeout(() => onSearchChange(query), 250);
    return () => clearTimeout(timer);
  }, [query, onSearchChange]);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label || selectedLabel || placeholder;

  const filtered = useMemo(() => {
    if (onSearchChange) return options;
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query, onSearchChange]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!onLoadMore || !hasMore || isLoadingMore) return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      onLoadMore();
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors cursor-pointer ${
          value
            ? "border-rose-300 bg-rose-50 text-rose-800 font-medium"
            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        <Building2 className="h-3.5 w-3.5 shrink-0" />
        <span className="max-w-[180px] truncate">{displayLabel}</span>
        {value ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear tenant filter"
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
            className="rounded p-0.5 hover:bg-rose-200/60"
          >
            <X className="h-3 w-3" />
          </span>
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-1.5 w-72 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type to search tenant..."
            autoFocus
            className="mb-1.5 h-8 w-full rounded border border-slate-300 px-2.5 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
          />
          <div
            onScroll={handleScroll}
            className="max-h-48 overflow-y-auto space-y-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => {
                onChange("", "");
                setOpen(false);
              }}
              className={`w-full rounded px-2.5 py-1.5 text-left hover:bg-slate-100 cursor-pointer ${
                !value ? "bg-slate-100 font-semibold text-slate-900" : "text-slate-700"
              }`}
            >
              {placeholder}
            </button>
            {filtered.length === 0 ? (
              <p className="px-2.5 py-2 text-slate-400">No matching tenants</p>
            ) : (
              filtered.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value, opt.label);
                    setOpen(false);
                  }}
                  className={`w-full rounded px-2.5 py-1.5 text-left hover:bg-slate-100 cursor-pointer ${
                    opt.value === value
                      ? "bg-rose-50 font-semibold text-rose-800"
                      : "text-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))
            )}
            {isLoadingMore && (
              <p className="px-2.5 py-1.5 text-center text-[11px] text-slate-400">
                Loading more...
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
