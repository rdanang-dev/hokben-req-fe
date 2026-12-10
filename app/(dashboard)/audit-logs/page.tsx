"use client";

import { useMemo, useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../components/data-table";
import { DateRangePicker } from "../../components/date-range-picker";
import { HighlightText } from "../../components/highlight-text";
import { TableFilters, type TableFilterDef } from "../../components/table-filters";
import {
  getAuditLogSummary,
  listAuditLogs,
  type AuditLogItem,
} from "../../lib/transactions-api";

const AUDIT_FILTERS: TableFilterDef[] = [
  {
    key: "action",
    label: "Action",
    options: [
      { value: "AUTH_LOGIN", label: "Login" },
      { value: "TX_CREATE", label: "TX Create" },
      { value: "TX_SUBMIT", label: "TX Submit" },
      { value: "TX_APPROVE", label: "TX Approve" },
      { value: "TX_REJECT", label: "TX Reject" },
      { value: "ACCESS_DENIED", label: "Access Denied" },
    ],
  },
  {
    key: "resource_type",
    label: "Resource",
    options: [
      { value: "transaction", label: "Transaction" },
      { value: "auth", label: "Auth" },
      { value: "user", label: "User" },
    ],
  },
];

export default function AuditLogsPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: summaryData, isLoading: isSummaryLoading } = useQuery({
    queryKey: ["audit-logs-summary"],
    queryFn: getAuditLogSummary,
  });

  const CHUNK_SIZE = 100;
  const offset = (page - 1) * pageSize;
  const backendPage = Math.floor(offset / CHUNK_SIZE) + 1;

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["audit-logs", backendPage, search, filters, startDate, endDate],
    placeholderData: keepPreviousData,
    queryFn: () =>
      listAuditLogs({
        page: backendPage,
        per_page: CHUNK_SIZE,
        search: search || undefined,
        action: filters.action || undefined,
        resource_type: filters.resource_type || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      }),
  });

  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    const sliceStart = offset % CHUNK_SIZE;
    return items.slice(sliceStart, sliceStart + pageSize);
  }, [data, offset, pageSize]);

  const columns = useMemo<ColumnDef<AuditLogItem>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: "Timestamp",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-mono text-xs text-slate-600">
            {new Date(row.original.created_at).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "action",
        header: "Action",
        enableSorting: false,
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold ${
              row.original.action === "ACCESS_DENIED"
                ? "bg-red-100 text-red-700"
                : "bg-slate-100 text-slate-800"
            }`}
          >
            {row.original.action && (
              <HighlightText text={row.original.action} query={search} />
            )}
          </span>
        ),
      },
      {
        accessorKey: "actor_email",
        header: "Actor",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-slate-700">
            <HighlightText text={row.original.actor_email || "-"} query={search} />
          </span>
        ),
      },
      {
        accessorKey: "resource_type",
        header: "Resource",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-slate-600">
            {row.original.resource_type}
            {row.original.resource_id
              ? ` (${row.original.resource_id.slice(0, 8)}...)`
              : ""}
          </span>
        ),
      },
      {
        accessorKey: "ip_address",
        header: "IP",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-500">
            {row.original.ip_address || "-"}
          </span>
        ),
      },
    ],
    [search]
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Audit Trail</h1>
        <p className="text-xs text-slate-500">
          Append-only tenant security and transaction event log
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {isSummaryLoading
          ? Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={`audit-skeleton-${idx}`}
                className="animate-pulse rounded-lg border border-slate-200 bg-white p-3"
              >
                <div className="h-3 w-16 rounded bg-slate-200" />
                <div className="mt-2 h-5 w-14 rounded bg-slate-200" />
              </div>
            ))
          : [
              { label: "Total Logs", value: summaryData?.total ?? 0, color: "text-slate-900" },
              { label: "Login", value: summaryData?.auth_login ?? 0, color: "text-blue-700" },
              { label: "TX Create", value: summaryData?.tx_create ?? 0, color: "text-slate-700" },
              { label: "TX Submit", value: summaryData?.tx_submit ?? 0, color: "text-amber-600" },
              { label: "TX Approve", value: summaryData?.tx_approve ?? 0, color: "text-emerald-600" },
              { label: "TX Reject", value: summaryData?.tx_reject ?? 0, color: "text-red-600" },
              { label: "Access Denied", value: summaryData?.access_denied ?? 0, color: "text-rose-700" },
            ].map((card) => (
              <div key={card.label} className="rounded-lg border border-slate-200 bg-white p-3">
                <p className="text-[11px] font-medium text-slate-500">{card.label}</p>
                <p className={`mt-1 text-lg font-bold tabular-nums ${card.color}`}>
                  {card.value.toLocaleString()}
                </p>
              </div>
            ))}
      </div>

      <DataTable
        columns={columns}
        data={visibleItems}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search actor or action..."
        onSearch={(s) => {
          setSearch(s);
          setPage(1);
        }}
        filtersNode={
          <div className="flex flex-wrap items-center gap-2">
            <TableFilters
              filters={AUDIT_FILTERS}
              values={filters}
              onChange={(k, v) => {
                setFilters((prev) => ({ ...prev, [k]: v }));
                setPage(1);
              }}
              onClear={() => {
                setFilters({});
                setPage(1);
              }}
            />
            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              onChange={(s, e) => {
                setStartDate(s);
                setEndDate(e);
                setPage(1);
              }}
            />
          </div>
        }
        serverPagination={{
          page,
          pageSize,
          total: data?.meta.total ?? 0,
          onPageChange: setPage,
          onPageSizeChange: (newSize) => {
            setPageSize(newSize);
            setPage(1);
          },
        }}
      />
    </div>
  );
}
