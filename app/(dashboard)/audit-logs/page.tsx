"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../components/data-table";
import { HighlightText } from "../../components/highlight-text";
import { TableFilters, type TableFilterDef } from "../../components/table-filters";
import { listAuditLogs, type AuditLogItem } from "../../lib/transactions-api";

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

  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", page, pageSize, search, filters],
    queryFn: () =>
      listAuditLogs({
        page,
        per_page: pageSize,
        search: search || undefined,
        action: filters.action || undefined,
        resource_type: filters.resource_type || undefined,
      }),
  });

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

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        isLoading={isLoading}
        searchPlaceholder="Search actor or action..."
        onSearch={(s) => {
          setSearch(s);
          setPage(1);
        }}
        filtersNode={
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
