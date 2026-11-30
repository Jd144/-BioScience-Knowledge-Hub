# Security Summary

This defensive security audit and hardening update resolves the high- and medium-severity vulnerabilities identified across the BioScience Hub backend APIs, Admin Panel frontend, AI integrations, file upload handlers, and database schema rules without altering existing public UI/UX or Voice AI behavior.

## Key Hardening Changes

1. **Strict Server-Issued Admin Authentication & Session Handling (`server/adminRoutes.ts`, `src/context/AdminAuthContext.tsx`, `src/pages/admin/AdminLoginPage.tsx`, `src/utils/safeApi.ts`)**
   - Removed all hardcoded fallback administrator credentials, static 20-digit secret codes, and fixed OTP fallbacks from both client and server code.
   - Eliminated legacy prefix- and length-based session token bypasses (`adm-session-*`, `client-admin-*`); `requireAdminAuth` now validates every request strictly against active server-stored random tokens and checks expiration.
   - Replaced client-side `localStorage`/`sessionStorage` token storage and `debugOtp` exposure with an in-memory session token store (`safeApi.ts`) and React Router `<Link>` navigation (`AdminProtectedRoute.tsx`, `AdminSettingsPage.tsx`) to prevent full-page reloads from dropping active admin sessions.
   - Added uniform per-IP failed login throttling, non-enumerating password reset responses, attempt caps on second-factor and password recovery codes, and CSPRNG OTP generation (`crypto.randomInt`).

2. **Role-Based Access Control, Mass Assignment & Prototype Pollution Defenses (`server/adminRoutes.ts`, `server/aiRoutes.ts`, `server/security/sanitize.ts`)**
   - Enforced `requireRoles` checks across AI Control Center endpoints (`superadmin` required for provider/model configuration), contact inquiry deletion/updates, and CMS routes.
   - Restricted request bodies on maintenance, opportunity updates, SEO settings, popups, and curriculum topics using allowlists (`pickAllowedFields`) and `__proto__`/`constructor`/`prototype` key stripping (`stripDangerousKeys`).

3. **SSRF, XSS, File Upload & CSV Injection Protections (`server/security/urlGuard.ts`, `server/security/sanitize.ts`, `server/ai/*.ts`, `src/pages/admin/AdminAiControlCenterPage.tsx`, `src/pages/admin/AdminContactNewsletterPage.tsx`, `src/components/assistant/SafeMarkdownRenderer.tsx`, `src/components/common/GroundedSearchAssistant.tsx`)**
   - Added DNS-resolved public URL validation (`assertPublicHttpUrl`, `safeFetchPublicUrl`) blocking loopback, private RFC1918, CGNAT, link-local/cloud metadata (`169.254.169.254`, `metadata.google.internal`), and IPv4-mapped IPv6 addresses across AI web research and URL verification.
   - Sanitized weekly digest HTML previews with `DOMPurify`, HTML-escaped all server-generated email template fields, rejected `javascript:`/`data:`/`//` links in Markdown and citation renderers, and updated CSV exports to use authenticated `fetch` + `Blob` downloads with formula-prefix neutralization (`=`, `+`, `-`, `@`).
   - Blocked `image/svg+xml` uploads, verified uploaded file magic bytes against MIME/extension pairs, and served `/api/admin/media-file/:filename` with path-confinement checks, `nosniff`, and sandboxed CSP headers.

4. **Prompt Injection, ReDoS, Rate Limiting & Database RLS Hardening (`server.ts`, `server/publicRoutes.ts`, `server/assistantRoutes.ts`, `server/ai/types.ts`, `src/context/AuthContext.tsx`, `supabase/migrations/01_bioscience_hub_schema.sql`)**
   - Moved search-grounding system instructions strictly server-side with topic length bounds and per-IP rate limiting.
   - Bounded regular-expression preprocessing on untrusted external HTML (`sanitizeUntrustedContent`), capped in-memory assistant rate/cache maps, filtered unpublished subjects (`isPublished !== false`), and enforced strict email/category validation on newsletter signups.
   - Updated `AuthContext.tsx` to read roles from `user_roles`, verify salted `SHA-256` local credentials, and completed `supabase/migrations/01_bioscience_hub_schema.sql` RLS policies for profile creation (`INSERT`), self-updates (`WITH CHECK`), and `user_roles` reads.

---

## PoC Verification

- **Regression Test Suite (`tests/security.regression.test.ts`):**
  - Verifies unauthenticated and forged `adm-session-*` / `client-admin-*` Bearer tokens receive HTTP `401` on protected admin and AI endpoints (`server/adminRoutes.ts` `requireAdminAuth`).
  - Confirms failed login throttling triggers HTTP `429` after 5 invalid attempts and `/api/admin/auth/forgot-password` returns uniform non-enumerating `200` responses without `debugOtp`.
  - Confirms `viewer` and `editor` sessions receive HTTP `403` when attempting higher-privilege mutations (`POST /api/admin/ai/config`, `DELETE /api/admin/contacts/:id`, `POST /api/admin/auth/users`).
  - Confirms SSRF URL/IP guards reject `127.0.0.1`, `169.254.169.254`, `::1`, `::ffff:127.0.0.1`, and `metadata.google.internal` (`server/security/urlGuard.ts`).
  - Confirms `image/svg+xml` rejection, spoofed PNG magic-byte rejection (`<script>` payload inside `.png`), path-traversal rejection on `/api/admin/media-file/..%2fpackage.json`, CSV formula escaping (`=`, `+`, `@`), prototype pollution key stripping (`__proto__`, `constructor`), bounded untrusted HTML sanitization latency, unpublished subject filtering (`404`), and preview-safe security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `x-powered-by` disabled).
- **Dependency Audit & Build Verification:**
  - Verified zero known dependency vulnerabilities across installed packages via package audit, TypeScript typechecking (`npm run lint`), full-stack production bundle compilation (`npm run build`), and live local HTTP smoke checks on port `3000`.
