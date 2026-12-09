# HokBen Transaction & Audit Frontend (`hokben-req-frontend`)

Next.js (App Router, TypeScript) dashboard using `@tanstack/react-table` v8, `@tanstack/react-query` v5, Axios with single-flight JWT refresh, Zod validation, and typed `ApiResponse<T>` wrap/unwrap helpers.

---

## 1. Prerequisites

- **Node.js** `22+` (supports `--experimental-strip-types` for running `.ts` unit tests directly)
- **pnpm** `11+` (`corepack enable`)

---

## 2. Install Packages & Configure Environment

```bash
cd hokben-req-frontend

# Install dependencies
pnpm install

# Configure backend proxy target
cp .env.example .env.local
# Default: API_BACKEND_URL=http://localhost:8080
```

---

## 3. Run Development Server

```bash
pnpm dev
```

Open `http://localhost:3000` (redirects to `/login` when unauthenticated).  
Next.js automatically proxies `/api/*`, `/swagger`, and `/swagger.yaml` to `API_BACKEND_URL`.

---

## 4. Verification, Tests & Production Build

```bash
# TypeScript typecheck
pnpm exec tsc --noEmit

# Unit tests (tests app/lib/api-response.ts wrap/unwrap & error extraction)
pnpm test

# ESLint
pnpm lint

# Production build (standalone output)
pnpm build
```
