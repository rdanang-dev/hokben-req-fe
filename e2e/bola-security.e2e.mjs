import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const BASE_URL = process.env.E2E_BASE_URL || "https://hokben-test.bydanang.xyz";
const CHROME_BIN = process.env.CHROME_BIN || "/usr/bin/chromium";

const STAFF_OWN_TX_ID = "2f03fbd3-7c58-4625-85dc-e3fcadadfdb0";
const STAFF_OWN_REF = "TRX-VOL-000002";

const STAFF2_SAME_TENANT_TX_ID = "ccc2f7c5-d8e1-4ca9-957b-57b8e3275dd0";
const STAFF2_SAME_TENANT_REF = "TRX-VOL-000001";

const VENDOR_OTHER_TENANT_TX_ID = "44f9f0b7-f1fd-4459-b5c8-afb1109eea6d";
const VENDOR_OTHER_TENANT_REF = "TRX-VOL-000005";

async function uiLogin(page, email, password) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.getByPlaceholder("name@company.com").fill(email);
  await page.getByPlaceholder("••••••••").fill(password);

  await Promise.all([
    page.waitForURL((url) => url.pathname.startsWith("/transactions"), { timeout: 15000 }),
    page.getByRole("button", { name: /sign in/i }).click(),
  ]);
  await page.waitForSelector("table", { timeout: 15000 });
}

async function searchTransactionsUi(page, keyword) {
  const searchInput = page.getByPlaceholder("Search ref or title...");
  if (!keyword) {
    await searchInput.fill("");
    await page.waitForTimeout(350);
    return;
  }
  await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes("/api/v1/transactions") && res.request().method() === "GET"
    ),
    searchInput.fill(keyword),
  ]);
  await page.waitForTimeout(250);
}

describe("Playwright UI Security & BOLA/IDOR Isolation", () => {
  let browser;

  before(async () => {
    browser = await chromium.launch({
      executablePath: CHROME_BIN,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  });

  after(async () => {
    if (browser) await browser.close();
  });

  it("enforces same-tenant BOLA (staff vs staff2), cross-tenant isolation, RBAC nav, password peek, and XSS rejection in UI", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // 1. Login page Lock/Unlock password peek + staff login
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    const pwInput = page.getByPlaceholder("••••••••");
    await page.getByPlaceholder("name@company.com").fill("staff@hokben.local");
    await pwInput.fill("Demo1234!");
    assert.equal(await pwInput.getAttribute("type"), "password");

    await page.getByRole("button", { name: "Show password" }).click();
    assert.equal(await pwInput.getAttribute("type"), "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    assert.equal(await pwInput.getAttribute("type"), "password");

    await Promise.all([
      page.waitForURL((url) => url.pathname.startsWith("/transactions"), { timeout: 15000 }),
      page.getByRole("button", { name: /sign in/i }).click(),
    ]);
    await page.waitForSelector("table", { timeout: 15000 });

    // 2. Staff RBAC in UI: Audit Logs nav link must be hidden
    assert.equal(await page.getByRole("link", { name: "Audit Logs" }).count(), 0);

    // 3. UI Search isolation: staff2 tx & vendor tx MUST NOT appear, own tx MUST appear
    await searchTransactionsUi(page, STAFF2_SAME_TENANT_REF);
    assert.equal(await page.locator("tbody tr", { hasText: STAFF2_SAME_TENANT_REF }).count(), 0);

    await searchTransactionsUi(page, VENDOR_OTHER_TENANT_REF);
    assert.equal(await page.locator("tbody tr", { hasText: VENDOR_OTHER_TENANT_REF }).count(), 0);

    await searchTransactionsUi(page, STAFF_OWN_REF);
    assert.equal(await page.locator("tbody tr", { hasText: STAFF_OWN_REF }).count(), 1);

    // 4. Direct browser-session BOLA/IDOR checks with active logged-in JWT
    const apiStatuses = await page.evaluate(
      async ({ ownId, sameTenantId, otherTenantId }) => {
        const token = localStorage.getItem("access_token");
        const headers = { Authorization: `Bearer ${token}` };
        const [own, sameTenant, otherTenant, auditLogs] = await Promise.all([
          fetch(`/api/v1/transactions/${ownId}`, { headers }).then((r) => r.status),
          fetch(`/api/v1/transactions/${sameTenantId}`, { headers }).then((r) => r.status),
          fetch(`/api/v1/transactions/${otherTenantId}`, { headers }).then((r) => r.status),
          fetch(`/api/v1/audit-logs`, { headers }).then((r) => r.status),
        ]);
        return { own, sameTenant, otherTenant, auditLogs };
      },
      {
        ownId: STAFF_OWN_TX_ID,
        sameTenantId: STAFF2_SAME_TENANT_TX_ID,
        otherTenantId: VENDOR_OTHER_TENANT_TX_ID,
      }
    );
    assert.deepEqual(apiStatuses, {
      own: 200,
      sameTenant: 403,
      otherTenant: 404,
      auditLogs: 403,
    });

    // 5. XSS payload via UI Create Transaction modal is rejected cleanly (400) & shows safe alert
    await searchTransactionsUi(page, "");
    await page.getByRole("button", { name: /new transaction/i }).click();
    await page.getByPlaceholder("TRX-HB-2026-0099").fill("TRX-UI-XSS-01");
    await page.getByPlaceholder("Pengadaan Kemasan Outlet").fill("<script>window.__xssFired=true</script>");
    await page.getByPlaceholder("1500000").fill("50000");

    const [xssRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/v1/transactions") && res.request().method() === "POST"
      ),
      page.getByRole("button", { name: /save draft/i }).click(),
    ]);
    assert.equal(xssRes.status(), 400);
    await page
      .locator('[role="alert"]:not(#__next-route-announcer__)')
      .waitFor({ state: "visible", timeout: 5000 });
    assert.equal(await page.evaluate(() => Boolean(window.__xssFired)), false);

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await context.close();
  });

  it("enforces cross-tenant UI isolation after logging in as vendor admin (admin@mitra.local)", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await uiLogin(page, "admin@mitra.local", "Demo1234!");

    // Vendor tenant admin can see Audit Logs link in nav
    assert.equal(await page.getByRole("link", { name: "Audit Logs" }).count(), 1);

    // HokBen HQ transaction must NOT appear for Vendor Tenant
    await searchTransactionsUi(page, STAFF_OWN_REF);
    assert.equal(await page.locator("tbody tr", { hasText: STAFF_OWN_REF }).count(), 0);

    // Vendor Tenant own transaction MUST appear
    await searchTransactionsUi(page, VENDOR_OTHER_TENANT_REF);
    assert.equal(await page.locator("tbody tr", { hasText: VENDOR_OTHER_TENANT_REF }).count(), 1);

    await context.close();
  });
});
