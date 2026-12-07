# Security Specification — Plataforma Imobiliária Ricardo Tolini

## 1. Data Invariants
1. **Public Catalog Privacy**: Documents in `properties`, `developments`, and `landingPages` with `status != 'publicado'` (`rascunho` or `oculto`) MUST NEVER be readable (`get` or `list`) by unauthenticated/non-admin users.
2. **PII Isolation**: Collection `leads` contains sensitive PII (`nome`, `telefone`, `email`). Public users may ONLY `create` a new lead with `status == 'novo'` and `consentimentoLgpd == true`; `get`, `list`, `update`, and `delete` on `leads` are strictly limited to verified administrators.
3. **RBAC Integrity**: Admin status is verified exclusively via `request.auth.uid` existence in `/admins/{uid}` or verified runtime owner email (`request.auth.token.email_verified == true`), never from client-supplied fields or unverified emails.
4. **Immutable Audit & Ownership**: `createdAt` and `ownerId` cannot be mutated after creation; `auditLogs` cannot be updated or deleted; all timestamps must match `request.time`.
5. **Document & Array Boundaries**: Every document ID must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string has explicit `.size()` bounds, and every array has bounded `.size()` limits to prevent resource poisoning.

## 2. The "Dirty Dozen" Payloads (Adversarial Tests)
1. **Unauthenticated Draft Read**: Anonymous `get` on `/properties/draft-1` where `status == 'rascunho'` -> MUST return `PERMISSION_DENIED`.
2. **Unauthenticated List Scraping**: Anonymous `list` on `/properties` without `where('status', '==', 'publicado')` -> MUST return `PERMISSION_DENIED`.
3. **Lead PII Exfiltration**: Anonymous or non-admin `get` / `list` on `/leads` -> MUST return `PERMISSION_DENIED`.
4. **Shadow Field Injection on Lead**: Public `create` on `/leads/lead-1` containing extra ghost field `isAdmin: true` or `role: 'administrador'` -> MUST return `PERMISSION_DENIED` (`hasOnly` rejection).
5. **Consent Bypass on Lead**: Public `create` on `/leads/lead-2` with `consentimentoLgpd: false` -> MUST return `PERMISSION_DENIED`.
6. **Pre-Qualified Lead Status Spoof**: Public `create` on `/leads/lead-3` with `status: 'convertido'` instead of `'novo'` -> MUST return `PERMISSION_DENIED`.
7. **Unverified Admin Email Spoof**: Signed-in user with `email: 'jonasweb2rj@gmail.com'` and `email_verified: false` attempting write to `/properties/prop-1` -> MUST return `PERMISSION_DENIED`.
8. **Self-Privilege Escalation**: Non-admin authenticated user writing `/admins/{uid}` with `{ role: 'administrador' }` -> MUST return `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: Writing `/properties/!invalid$id...` (1.5KB junk ID) -> MUST return `PERMISSION_DENIED` (`isValidId` rejection).
10. **Client Timestamp Forgery**: Creating `/properties/prop-2` with backdated `createdAt` not equal to `request.time` -> MUST return `PERMISSION_DENIED`.
11. **Immutable Owner Mutation**: Updating `/properties/prop-1` to change `ownerId` or `createdAt` -> MUST return `PERMISSION_DENIED`.
12. **Audit Log Tampering**: Attempting `update` or `delete` on `/auditLogs/log-1` even as admin -> MUST return `PERMISSION_DENIED`.
