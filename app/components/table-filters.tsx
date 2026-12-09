"use client";

import { Button } from "./button";

export interface TableFilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

interface TableFiltersProps {
  filters: TableFilterDef[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onClear: () => void;
}

/** Compact select filters + clear button for DataTable toolbars (from ion-living-dashboard). */
export function TableFilters({
  filters,
  values,
  onChange,
  onClear,
}: TableFiltersProps) {
  const hasActive = filters.some((f) => (values[f.key] ?? "") !== "");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {filters.map((filter) => (
        <select
          key={filter.key}
          value={values[filter.key] ?? ""}
          onChange={(e) => onChange(filter.key, e.target.value)}
          title={filter.label}
          className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
        >
          <option value="">{filter.label}: All</option>
          {filter.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ))}
      {hasActive && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClear}
          className="h-9 text-xs text-slate-600"
        >
          Clear Filters
        </Button>
      )}
    </div>
  );
}
