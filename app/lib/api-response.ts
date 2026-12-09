/// Typed API response wrappers & unwrappers matching the Go backend's
/// Response and PaginatedResponse JSON envelopes.

export interface ApiResponse<T> {
  success: boolean;
  status_code: number;
  message: string;
  data: T;
  error?: string | Record<string, string>;
}

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface PaginatedApiResponse<T> {
  success: boolean;
  status_code: number;
  message: string;
  data: T[];
  meta: PaginationMeta;
  error?: string | Record<string, string>;
}

export class ApiClientError extends Error {
  statusCode: number;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    statusCode = 500,
    errorDetail?: string | Record<string, string>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    if (errorDetail && typeof errorDetail === "object") {
      this.fieldErrors = errorDetail;
    }
  }
}

/**
 * Unwraps a typed backend `ApiResponse<T>` envelope and returns `T`.
 * Throws `ApiClientError` when `success` is false or `status_code >= 400`.
 */
export function unwrapResponse<T>(envelope: ApiResponse<T>): T {
  if (!envelope || !envelope.success || envelope.status_code >= 400) {
    throw new ApiClientError(
      envelope?.message || "Unexpected API response",
      envelope?.status_code ?? 500,
      envelope?.error
    );
  }
  return envelope.data;
}

/**
 * Unwraps a typed backend `PaginatedApiResponse<T>` envelope into `{ items, meta }`.
 */
export function unwrapPaginatedResponse<T>(
  envelope: PaginatedApiResponse<T>
): { items: T[]; meta: PaginationMeta } {
  if (!envelope || !envelope.success || envelope.status_code >= 400) {
    throw new ApiClientError(
      envelope?.message || "Unexpected paginated API response",
      envelope?.status_code ?? 500,
      envelope?.error
    );
  }
  return {
    items: envelope.data ?? [],
    meta: envelope.meta ?? { page: 1, per_page: 10, total: 0, total_pages: 0 },
  };
}

/**
 * Wraps a typed payload `T` into a canonical `ApiResponse<T>` envelope.
 */
export function wrapResponse<T>(
  data: T,
  options?: { message?: string; status_code?: number }
): ApiResponse<T> {
  const status_code = options?.status_code ?? 200;
  return {
    success: status_code < 400,
    status_code,
    message: options?.message ?? "Success",
    data,
  };
}

/**
 * Wraps a typed array `T[]` + pagination metadata into `PaginatedApiResponse<T>`.
 */
export function wrapPaginatedResponse<T>(
  items: T[],
  meta: PaginationMeta,
  options?: { message?: string; status_code?: number }
): PaginatedApiResponse<T> {
  const status_code = options?.status_code ?? 200;
  return {
    success: status_code < 400,
    status_code,
    message: options?.message ?? "Success",
    data: items,
    meta,
  };
}

/**
 * Wraps an error into a safe `ApiResponse<null>` envelope without leaking internal traces.
 */
export function wrapErrorResponse(
  message: string,
  statusCode = 400,
  error?: string | Record<string, string>
): ApiResponse<null> {
  return {
    success: false,
    status_code: statusCode,
    message,
    data: null,
    ...(error ? { error } : {}),
  };
}

/**
 * Safely extracts user-facing error messages from Axios, ApiClientError, or unknown errors.
 */
export function extractApiError(err: unknown): {
  message: string;
  statusCode?: number;
  fieldErrors?: Record<string, string>;
} {
  if (err instanceof ApiClientError) {
    return {
      message: err.message,
      statusCode: err.statusCode,
      fieldErrors: err.fieldErrors,
    };
  }

  if (typeof err === "object" && err !== null && "response" in err) {
    const resp = (err as { response?: { status?: number; data?: Partial<ApiResponse<unknown>> } }).response;
    const payload = resp?.data;
    const statusCode = payload?.status_code ?? resp?.status;
    const fieldErrors =
      payload?.error && typeof payload.error === "object"
        ? (payload.error as Record<string, string>)
        : undefined;
    return {
      message: payload?.message || "Request failed. Please verify your input and try again.",
      statusCode,
      fieldErrors,
    };
  }

  if (err instanceof Error) {
    return { message: err.message };
  }

  return { message: "An unexpected error occurred." };
}
