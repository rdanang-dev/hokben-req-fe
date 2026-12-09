import test from "node:test";
import assert from "node:assert/strict";
import {
  ApiClientError,
  extractApiError,
  unwrapPaginatedResponse,
  unwrapResponse,
  wrapErrorResponse,
  wrapPaginatedResponse,
  wrapResponse,
} from "../api-response.ts";

test("wrapResponse and unwrapResponse round-trip", () => {
  const payload = { id: "tx-1", amount: 50000 };
  const wrapped = wrapResponse(payload, { status_code: 201, message: "Created" });
  assert.equal(wrapped.success, true);
  assert.equal(wrapped.status_code, 201);
  assert.deepEqual(unwrapResponse(wrapped), payload);
});

test("wrapPaginatedResponse and unwrapPaginatedResponse round-trip", () => {
  const items = [{ id: "tx-1" }, { id: "tx-2" }];
  const meta = { page: 1, per_page: 10, total: 2, total_pages: 1 };
  const wrapped = wrapPaginatedResponse(items, meta);
  assert.equal(wrapped.success, true);
  assert.deepEqual(unwrapPaginatedResponse(wrapped), { items, meta });
});

test("unwrapResponse throws ApiClientError on error envelope", () => {
  const errEnv = wrapErrorResponse("Forbidden", 403, { id: "no access" });
  assert.equal(errEnv.success, false);
  assert.throws(
    () => unwrapResponse(errEnv),
    (err) => err instanceof ApiClientError && err.statusCode === 403 && err.fieldErrors?.id === "no access"
  );
});

test("extractApiError extracts Axios error envelope safely", () => {
  const axiosLike = {
    response: {
      status: 422,
      data: { success: false, status_code: 422, message: "Validation error", error: { amount: "must be > 0" } },
    },
  };
  const extracted = extractApiError(axiosLike);
  assert.equal(extracted.statusCode, 422);
  assert.equal(extracted.message, "Validation error");
  assert.deepEqual(extracted.fieldErrors, { amount: "must be > 0" });
});
