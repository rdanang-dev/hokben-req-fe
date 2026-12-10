"use client";

import { useMemo, useState, useCallback, type FormEvent } from "react";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { z } from "zod";
import { Plus, Check, X, Send, Trash2, Pencil, Ban, Eye, Clock, CheckCircle2, XCircle } from "lucide-react";
import { DataTable } from "../../components/data-table";
import { DateRangePicker } from "../../components/date-range-picker";
import { HighlightText } from "../../components/highlight-text";
import { SearchableSelect } from "../../components/searchable-select";
import { TableFilters, type TableFilterDef } from "../../components/table-filters";
import { Button } from "../../components/button";
import { useAuth } from "../../lib/auth-context";
import { extractApiError } from "../../lib/api-response";
import {
  approveTransaction,
  cancelTransaction,
  createTransaction,
  deleteTransaction,
  getTransaction,
  getTransactionSummary,
  listTenants,
  listTransactions,
  rejectTransaction,
  submitTransaction,
  updateTransaction,
  type TransactionCategory,
  type TransactionItem,
} from "../../lib/transactions-api";

const txSchema = z.object({
  reference_no: z.string().min(3, "Reference number must be at least 3 chars").max(64),
  title: z.string().min(3, "Title must be at least 3 chars").max(200),
  description: z.string().max(2000),
  category: z.enum(["procurement", "reimbursement", "vendor_payout", "operational"]),
  amount: z.number().positive("Amount must be greater than 0"),
  currency: z.string().length(3),
});

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-zinc-100 text-zinc-600",
};

const FILTER_DEFS: TableFilterDef[] = [
  {
    key: "status",
    label: "Status",
    options: [
      { value: "draft", label: "Draft" },
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "rejected", label: "Rejected" },
      { value: "cancelled", label: "Cancelled" },
    ],
  },
  {
    key: "category",
    label: "Category",
    options: [
      { value: "procurement", label: "Procurement" },
      { value: "vendor_payout", label: "Vendor Payout" },
      { value: "reimbursement", label: "Reimbursement" },
      { value: "operational", label: "Operational" },
    ],
  },
];

export default function TransactionsPage() {
  const qc = useQueryClient();
  const { user, hasPermission } = useAuth();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [tenantFilter, setTenantFilter] = useState("");
  const [tenantLabel, setTenantLabel] = useState("");
  const [tenantSearch, setTenantSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState<string>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [actionError, setActionError] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [refNo, setRefNo] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("procurement");
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [detailTxId, setDetailTxId] = useState<string | null>(null);
  const [rejectTx, setRejectTx] = useState<TransactionItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  const { data: detailTx, isLoading: isDetailLoading } = useQuery({
    queryKey: ["transaction-detail", detailTxId],
    queryFn: () => getTransaction(detailTxId!),
    enabled: Boolean(detailTxId),
  });

  const isSuperadmin = (user?.roles ?? []).includes("superadmin");

  const {
    data: tenantsPages,
    fetchNextPage: fetchNextTenants,
    hasNextPage: hasMoreTenants,
    isFetchingNextPage: isLoadingMoreTenants,
  } = useInfiniteQuery({
    queryKey: ["tenants-list", tenantSearch],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      listTenants({ page: pageParam, per_page: 10, search: tenantSearch || undefined }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.total_pages
        ? lastPage.meta.page + 1
        : undefined,
    enabled: isSuperadmin,
  });

  const tenantOptions = useMemo(
    () =>
      (tenantsPages?.pages ?? [])
        .flatMap((p) => p.items)
        .map((t) => ({ value: t.id, label: t.name })),
    [tenantsPages]
  );

  // Lazy 100-row chunk pagination: fetch 100 rows from backend and slice locally per pageSize.
  const CHUNK_SIZE = 100;
  const offset = (page - 1) * pageSize;
  const backendPage = Math.floor(offset / CHUNK_SIZE) + 1;

  const queryKey = ["transactions", backendPage, search, filters, tenantFilter, startDate, endDate, sortBy, sortDir];
  const { data, isLoading, isFetching } = useQuery({
    queryKey,
    placeholderData: keepPreviousData,
    queryFn: () =>
      listTransactions({
        page: backendPage,
        per_page: CHUNK_SIZE,
        tenant_id: tenantFilter || undefined,
        search: search || undefined,
        status: filters.status || undefined,
        category: filters.category || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sort_by: sortBy || undefined,
        sort_dir: sortDir,
      }),
  });

  const visibleItems = useMemo(() => {
    const items = data?.items ?? [];
    const sliceStart = offset % CHUNK_SIZE;
    return items.slice(sliceStart, sliceStart + pageSize);
  }, [data, offset, pageSize]);

  const { data: summaryData, isLoading: isSummaryLoading } = useQuery({
    queryKey: ["transactions-summary", tenantFilter],
    queryFn: () => getTransactionSummary(tenantFilter || undefined),
  });

  const kpi = useMemo(
    () => ({
      total: summaryData?.total ?? data?.meta.total ?? 0,
      drafts: summaryData?.drafts ?? 0,
      pending: summaryData?.pending ?? 0,
      approved: summaryData?.approved ?? 0,
      rejected: summaryData?.rejected ?? 0,
      cancelled: summaryData?.cancelled ?? 0,
      categories: summaryData?.categories ?? {},
    }),
    [summaryData, data]
  );

  const openCreateModal = () => {
    setEditingTx(null);
    setRefNo("");
    setTitle("");
    setDescription("");
    setCategory("procurement");
    setAmount("");
    setFormError(null);
    setShowModal(true);
  };

  const openEditModal = useCallback((tx: TransactionItem) => {
    setEditingTx(tx);
    setRefNo(tx.reference_no);
    setTitle(tx.title);
    setDescription(tx.description);
    setCategory(tx.category);
    setAmount(String(tx.amount));
    setFormError(null);
    setShowModal(true);
  }, []);

  const handleAction = useCallback(
    async (fn: () => Promise<unknown>) => {
      setActionError(null);
      try {
        await fn();
        await qc.invalidateQueries({ queryKey: ["transactions"] });
      } catch (err) {
        setActionError(extractApiError(err).message);
      }
    },
    [qc]
  );

  const saveMutation = useMutation({
    mutationFn: async (parsed: z.infer<typeof txSchema>) => {
      if (editingTx) {
        return updateTransaction(editingTx.id, {
          title: parsed.title,
          description: parsed.description,
          category: parsed.category,
          amount: parsed.amount,
        });
      }
      return createTransaction(parsed);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["transactions"] });
      setShowModal(false);
      setEditingTx(null);
      setFormError(null);
    },
    onError: (err) => {
      setFormError(extractApiError(err).message);
    },
  });

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = txSchema.safeParse({
      reference_no: refNo.trim(),
      title: title.trim(),
      description: description.trim(),
      category,
      amount: Number(amount),
      currency: "IDR",
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid transaction input");
      return;
    }

    saveMutation.mutate(parsed.data);
  }

  const columns = useMemo<ColumnDef<TransactionItem>[]>(
    () => [
      {
        accessorKey: "reference_no",
        header: "Reference",
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setDetailTxId(row.original.id)}
            className="font-mono text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
          >
            <HighlightText text={row.original.reference_no} query={search} />
          </button>
        ),
      },
      {
        accessorKey: "title",
        header: "Title",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900">
              <HighlightText text={row.original.title} query={search} />
            </p>
            {row.original.created_by_name && (
              <p className="text-xs text-slate-500">By {row.original.created_by_name}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs capitalize text-slate-600">
            {row.original.category.replace("_", " ")}
          </span>
        ),
      },
      {
        accessorKey: "tenant_name",
        header: "Tenant",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-slate-600">
            {row.original.tenant_name || row.original.tenant_id}
          </span>
        ),
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {row.original.currency}{" "}
            {row.original.amount.toLocaleString("id-ID")}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
              STATUS_BADGE[row.original.status] ?? "bg-slate-100 text-slate-700"
            }`}
          >
            {row.original.status}
          </span>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Created At",
        cell: ({ row }) => (
          <span className="whitespace-nowrap font-mono text-xs text-slate-500">
            {new Date(row.original.created_at).toLocaleString()}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => {
          const tx = row.original;
          const isOwner = user?.id === tx.created_by;
          return (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDetailTxId(tx.id)}
                title="View details & timeline"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                Detail
              </button>
              {tx.status === "draft" && isOwner && hasPermission("transaction.update") && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEditModal(tx)}
                  title="Edit draft"
                >
                  <Pencil className="h-3.5 w-3.5 text-slate-600" />
                </Button>
              )}

              {tx.status === "draft" && isOwner && hasPermission("transaction.create") && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => handleAction(() => submitTransaction(tx.id))}
                  title="Submit for approval"
                >
                  <Send className="h-3.5 w-3.5 mr-1" />
                  Submit
                </Button>
              )}

              {(tx.status === "draft" || tx.status === "pending") &&
                isOwner &&
                hasPermission("transaction.update") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleAction(() => cancelTransaction(tx.id))}
                    title="Cancel transaction"
                  >
                    <Ban className="h-3.5 w-3.5 text-amber-600" />
                  </Button>
                )}

              {tx.status === "pending" &&
                !isOwner &&
                hasPermission("transaction.approve") && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(() => approveTransaction(tx.id))}
                      title="Approve"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectTx(tx);
                        setRejectReason("");
                        setRejectError(null);
                      }}
                      title="Reject"
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-800 hover:underline cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </>
                )}

              {tx.status === "draft" &&
                isOwner &&
                hasPermission("transaction.delete") && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleAction(() => deleteTransaction(tx.id))}
                    title="Delete draft"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                )}
            </div>
          );
        },
      },
    ],
    [user, hasPermission, handleAction, openEditModal, search]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Transactions & Approvals
          </h1>
          <p className="text-xs text-slate-500">
            Tenant-isolated workflow with maker-checker approval and immutable audit trail
          </p>
        </div>

        {hasPermission("transaction.create") && (
          <Button onClick={openCreateModal}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Transaction
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {isSummaryLoading
          ? Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`kpi-skeleton-${idx}`}
                className="animate-pulse rounded-lg border border-slate-200 bg-white p-3.5"
              >
                <div className="h-3 w-20 rounded bg-slate-200" />
                <div className="mt-2 h-6 w-24 rounded bg-slate-200" />
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2">
                  <div className="h-2.5 w-full rounded bg-slate-100" />
                  <div className="h-2.5 w-full rounded bg-slate-100" />
                  <div className="h-2.5 w-full rounded bg-slate-100" />
                  <div className="h-2.5 w-full rounded bg-slate-100" />
                </div>
              </div>
            ))
          : [
              { key: "all", label: "Total Records", value: kpi.total, color: "text-slate-900" },
              { key: "draft", label: "Draft", value: kpi.drafts, color: "text-slate-700" },
              { key: "pending", label: "Pending", value: kpi.pending, color: "text-amber-600" },
              { key: "approved", label: "Approved", value: kpi.approved, color: "text-emerald-600" },
              { key: "rejected", label: "Rejected", value: kpi.rejected, color: "text-red-600" },
              { key: "cancelled", label: "Cancelled", value: kpi.cancelled, color: "text-zinc-600" },
            ].map((card) => {
              const cat = kpi.categories[card.key];
              return (
                <div key={card.key} className="rounded-lg border border-slate-200 bg-white p-3.5">
                  <p className="text-xs font-medium text-slate-500">{card.label}</p>
                  <p className={`mt-1 text-xl font-bold tabular-nums ${card.color}`}>
                    {card.value.toLocaleString()}
                  </p>
                  {cat && (
                    <div className="mt-2 space-y-0.5 border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
                      <div className="flex justify-between">
                        <span>Procurement</span>
                        <span className="font-medium text-slate-700 tabular-nums">{cat.procurement.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Vendor Payout</span>
                        <span className="font-medium text-slate-700 tabular-nums">{cat.vendor_payout.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Reimbursement</span>
                        <span className="font-medium text-slate-700 tabular-nums">{cat.reimbursement.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Operational</span>
                        <span className="font-medium text-slate-700 tabular-nums">{cat.operational.toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {actionError}
        </div>
      )}

      <DataTable
        columns={columns}
        data={visibleItems}
        isLoading={isLoading}
        isFetching={isFetching}
        searchPlaceholder="Search ref or title..."
        onSearch={(s) => {
          setSearch(s);
          setPage(1);
        }}
        onSortChange={(col, dir) => {
          if (col && dir) {
            setSortBy(col);
            setSortDir(dir);
          } else {
            setSortBy("created_at");
            setSortDir("desc");
          }
          setPage(1);
        }}
        filtersNode={
          <div className="flex flex-wrap items-center gap-2">
            {isSuperadmin && (
              <SearchableSelect
                options={tenantOptions}
                value={tenantFilter}
                selectedLabel={tenantLabel}
                onChange={(v, lbl) => {
                  setTenantFilter(v);
                  setTenantLabel(lbl ?? "");
                  setPage(1);
                }}
                onSearchChange={setTenantSearch}
                onLoadMore={() => fetchNextTenants()}
                hasMore={Boolean(hasMoreTenants)}
                isLoadingMore={isLoadingMoreTenants}
                placeholder="All Tenants"
              />
            )}
            <TableFilters
              filters={FILTER_DEFS}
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingTx ? "Edit Transaction Draft" : "Create Transaction Draft"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Reference Number
                </label>
                <input
                  value={refNo}
                  onChange={(e) => setRefNo(e.target.value)}
                  placeholder="TRX-HB-2026-0099"
                  disabled={Boolean(editingTx)}
                  required
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm disabled:bg-slate-100 focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Pengadaan Kemasan Outlet"
                  required
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm focus:border-rose-500 focus:outline-none"
                  >
                    <option value="procurement">Procurement</option>
                    <option value="vendor_payout">Vendor Payout</option>
                    <option value="reimbursement">Reimbursement</option>
                    <option value="operational">Operational</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Amount (IDR)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="1500000"
                    required
                    className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-rose-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional justification details..."
                  className="w-full rounded-md border border-slate-300 p-2.5 text-sm focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Saving..." : editingTx ? "Update Draft" : "Save Draft"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailTxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Transaction Detail &amp; Timeline
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  {detailTx?.reference_no ?? detailTxId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTxId(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {isDetailLoading || !detailTx ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading transaction details...
              </p>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <div className="col-span-2">
                    <span className="text-slate-500">Title</span>
                    <p className="font-semibold text-slate-900">{detailTx.title}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Category</span>
                    <p className="font-medium capitalize text-slate-800">
                      {detailTx.category.replace("_", " ")}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Amount</span>
                    <p className="font-semibold text-slate-900">
                      {new Intl.NumberFormat("id-ID", {
                        style: "currency",
                        currency: detailTx.currency || "IDR",
                        maximumFractionDigits: 0,
                      }).format(detailTx.amount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Status</span>
                    <p className="mt-0.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          STATUS_BADGE[detailTx.status] ?? "bg-slate-100"
                        }`}
                      >
                        {detailTx.status}
                      </span>
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Created By</span>
                    <p className="font-medium text-slate-800">
                      {detailTx.created_by_name || detailTx.created_by}
                    </p>
                  </div>
                  {detailTx.description && (
                    <div className="col-span-2">
                      <span className="text-slate-500">Description</span>
                      <p className="text-slate-700">{detailTx.description}</p>
                    </div>
                  )}
                </div>

                {detailTx.rejection_reason && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <span className="font-semibold">Rejection Reason:</span>{" "}
                    {detailTx.rejection_reason}
                  </div>
                )}

                <div>
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Transaction Flow / Timeline
                  </h3>
                  <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
                    {(detailTx.timeline ?? []).map((ev, idx) => {
                      const icon =
                        ev.action === "approve" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : ev.action === "reject" ? (
                          <XCircle className="h-4 w-4 text-red-600" />
                        ) : ev.action === "submit" ? (
                          <Send className="h-3.5 w-3.5 text-amber-600" />
                        ) : ev.action === "cancel" ? (
                          <Ban className="h-3.5 w-3.5 text-zinc-500" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-blue-600" />
                        );
                      return (
                        <li key={`${ev.action}-${idx}`} className="relative">
                          <span className="absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white ring-2 ring-slate-200">
                            {icon}
                          </span>
                          <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                            <span className="font-semibold capitalize text-slate-900">
                              {ev.action}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500">
                              {new Date(ev.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            By{" "}
                            <span className="font-medium text-slate-800">
                              {ev.actor_name || ev.actor_id}
                            </span>
                          </p>
                          {ev.notes && (
                            <p className="mt-1 rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">
                              {ev.notes}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setDetailTxId(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {rejectTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Reject Transaction
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  {rejectTx.reference_no} · {rejectTx.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTx(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {rejectError && (
              <div
                role="alert"
                className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {rejectError}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmed = rejectReason.trim();
                if (trimmed.length < 3) {
                  setRejectError("Rejection reason must be at least 3 characters.");
                  return;
                }
                setRejectError(null);
                await handleAction(() => rejectTransaction(rejectTx.id, trimmed));
                setRejectTx(null);
              }}
              className="space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Rejection Reason
                </label>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Jelaskan alasan penolakan transaksi (min. 3 karakter)..."
                  required
                  minLength={3}
                  maxLength={500}
                  className="w-full rounded-md border border-slate-300 p-2.5 text-sm focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRejectTx(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="danger">
                  Confirm Reject
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
