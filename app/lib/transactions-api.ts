import { deleteData, fetchOne, fetchPaginated, postData, putData } from "./api";
import type { PaginationMeta } from "./api-response";

export type TransactionStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

export type TransactionCategory =
  | "procurement"
  | "reimbursement"
  | "vendor_payout"
  | "operational";

export interface TransactionTimelineItem {
  action: string;
  actor_id: string;
  actor_name?: string;
  notes?: string;
  created_at: string;
}

export interface TransactionItem {
  id: string;
  tenant_id: string;
  created_by: string;
  created_by_name?: string;
  approved_by?: string;
  approved_by_name?: string;
  reference_no: string;
  title: string;
  description: string;
  category: TransactionCategory;
  amount: number;
  currency: string;
  status: TransactionStatus;
  rejection_reason?: string;
  submitted_at?: string;
  decided_at?: string;
  created_at: string;
  updated_at: string;
  timeline?: TransactionTimelineItem[];
}

export interface CreateTransactionInput {
  reference_no: string;
  title: string;
  description: string;
  category: TransactionCategory;
  amount: number;
  currency: string;
}

export interface UpdateTransactionInput {
  title: string;
  description: string;
  category: TransactionCategory;
  amount: number;
}

export interface AuditLogItem {
  id: string;
  tenant_id: string;
  actor_id?: string;
  actor_email?: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  ip_address?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export function listTransactions(params: {
  page?: number;
  per_page?: number;
  status?: string;
  category?: string;
  search?: string;
  sort_by?: string;
  sort_dir?: string;
}): Promise<{ items: TransactionItem[]; meta: PaginationMeta }> {
  return fetchPaginated<TransactionItem>("/transactions", params);
}

export function getTransaction(id: string): Promise<TransactionItem> {
  return fetchOne<TransactionItem>(`/transactions/${id}`);
}

function idempotencyHeaders(): Record<string, string> {
  const key =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return { "Idempotency-Key": key };
}

export function createTransaction(input: CreateTransactionInput): Promise<TransactionItem> {
  return postData<CreateTransactionInput, TransactionItem>("/transactions", input, idempotencyHeaders());
}

export function updateTransaction(
  id: string,
  input: UpdateTransactionInput
): Promise<TransactionItem> {
  return putData<UpdateTransactionInput, TransactionItem>(`/transactions/${id}`, input);
}

export function submitTransaction(id: string): Promise<TransactionItem> {
  return postData<Record<string, never>, TransactionItem>(`/transactions/${id}/submit`, {}, idempotencyHeaders());
}

export function approveTransaction(id: string): Promise<TransactionItem> {
  return postData<Record<string, never>, TransactionItem>(`/transactions/${id}/approve`, {}, idempotencyHeaders());
}

export function rejectTransaction(id: string, reason: string): Promise<TransactionItem> {
  return postData<{ reason: string }, TransactionItem>(
    `/transactions/${id}/reject`,
    { reason },
    idempotencyHeaders()
  );
}

export function cancelTransaction(id: string): Promise<TransactionItem> {
  return postData<Record<string, never>, TransactionItem>(`/transactions/${id}/cancel`, {}, idempotencyHeaders());
}

export function deleteTransaction(id: string): Promise<void> {
  return deleteData(`/transactions/${id}`);
}

export function listAuditLogs(params: {
  page?: number;
  per_page?: number;
  action?: string;
  resource_type?: string;
  search?: string;
}): Promise<{ items: AuditLogItem[]; meta: PaginationMeta }> {
  return fetchPaginated<AuditLogItem>("/audit-logs", params);
}
