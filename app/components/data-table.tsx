"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, ArrowUpDown, Search, X } from "lucide-react";
import { Button } from "./button";

interface ServerPagination {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  isLoading?: boolean;
  isFetching?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  onSearch?: (search: string) => void;
  onSortChange?: (columnId: string, direction: "asc" | "desc" | null) => void;
  filtersNode?: React.ReactNode;
  serverPagination?: ServerPagination;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  isLoading,
  isFetching,
  searchPlaceholder = "Search...",
  emptyMessage = "No records found.",
  onSearch,
  onSortChange,
  filtersNode,
  serverPagination,
}: DataTableProps<TData, TValue>) {
  const [searchInput, setSearchInput] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pageInput, setPageInput] = useState("1");
  const onSearchRef = useRef(onSearch);
  const prevSearchRef = useRef(searchInput);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    if (!onSearchRef.current) return;
    if (prevSearchRef.current === searchInput) return;
    const timer = setTimeout(() => {
      prevSearchRef.current = searchInput;
      onSearchRef.current?.(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleSortChange = useCallback(
    (updater: SortingState | ((old: SortingState) => SortingState)) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      setSorting(next);
      if (onSortChange) {
        if (next.length > 0) {
          onSortChange(next[0].id, next[0].desc ? "desc" : "asc");
        } else {
          onSortChange("", null);
        }
      }
    },
    [sorting, onSortChange]
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: handleSortChange,
    state: {
      sorting,
      ...(serverPagination
        ? {
            pagination: {
              pageIndex: Math.max(0, serverPagination.page - 1),
              pageSize: serverPagination.pageSize,
            },
          }
        : {}),
    },
    manualSorting: true,
    ...(serverPagination
      ? {
          manualPagination: true,
          pageCount: Math.max(
            1,
            Math.ceil(serverPagination.total / serverPagination.pageSize)
          ),
        }
      : {}),
  });

  const pageCount = table.getPageCount();
  const currentPageIndex = table.getState().pagination.pageIndex;

  useEffect(() => {
    setPageInput(String(currentPageIndex + 1));
  }, [currentPageIndex]);

  const handleGoToPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverPagination) return;
    const parsed = parseInt(pageInput, 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(1, Math.min(pageCount, parsed));
    setPageInput(String(clamped));
    serverPagination.onPageChange(clamped);
  };

  const paginationControls = serverPagination ? (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
      <div>
        Showing page <span className="font-semibold">{currentPageIndex + 1}</span>{" "}
        of <span className="font-semibold">{pageCount}</span> ({serverPagination.total}{" "}
        total)
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {serverPagination.onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={serverPagination.pageSize}
              onChange={(e) =>
                serverPagination.onPageSizeChange?.(Number(e.target.value))
              }
              className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
            >
              {[10, 20, 50, 100].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
        <form onSubmit={handleGoToPage} className="inline-flex items-center gap-1.5">
          <span>Page:</span>
          <input
            type="number"
            min={1}
            max={pageCount}
            aria-label="Go to page"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            className="h-8 w-16 rounded-md border border-slate-300 bg-white px-2 text-center text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
          />
          <Button type="submit" variant="secondary" size="sm">
            Go
          </Button>
        </form>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={currentPageIndex <= 0}
            onClick={() => serverPagination.onPageChange(currentPageIndex)}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Prev
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={currentPageIndex + 1 >= pageCount}
            onClick={() => serverPagination.onPageChange(currentPageIndex + 2)}
          >
            Next
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>
    </div>
  ) : null;

  const skeletonRows = Math.min(serverPagination?.pageSize ?? 5, 10);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {onSearch && (
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
          {filtersNode}
        </div>
      </div>

      <div
        className={`overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm transition-opacity ${
          isFetching && !isLoading ? "opacity-60" : "opacity-100"
        }`}
      >
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <th key={header.id} className="px-4 py-3 whitespace-nowrap">
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              Array.from({ length: skeletonRows }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`} className="animate-pulse">
                  {columns.map((_, cIdx) => (
                    <td key={`skeleton-${rIdx}-${cIdx}`} className="px-4 py-3.5">
                      <div className="h-4 w-full max-w-[140px] rounded bg-slate-200" />
                    </td>
                  ))}
                </tr>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-sm text-slate-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 text-slate-700">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {paginationControls}
    </div>
  );
}
