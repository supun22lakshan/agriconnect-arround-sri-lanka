# API Foundation

Base URL: `/api`

## Health
- `GET /health` — API liveness.

## Authentication
- `POST /auth/register` — create a farmer or customer account.
- `POST /auth/login` — authenticate and set the HttpOnly access cookie.
- `POST /auth/logout` — clear the access cookie.
- `GET /auth/me` — return the authenticated account.

Registration accepts `role=farmer` with farm name, district and province, or `role=customer` with customer type and NIC format. New farmer accounts start as `pending` and cannot publish products until an administrator verifies them. NIC format validation does not establish identity.

## Marketplace products
- `GET /products` — list available, in-stock, unexpired products from verified farmers.
  - Query: `page`, `limit`, `category`, `district`, `farmer`, `customerType=retail|wholesale`, `minPrice`, `maxPrice`, `sort=newest|price_asc|price_desc`.
- `GET /products/mine` — farmer-only paginated listing inventory, including hidden and expired listings; optional `page`, `limit`, `status` filters and summary counts.
- `GET /products/:id` — retrieve one available product.
- `POST /products` — farmer-only listing creation. Multipart form fields plus one or more `images` files (JPG, PNG or WebP; max 5 files, 5 MB each). Farmer profile must be verified.
- `PATCH /products/:id` — owner-only update of an active, unexpired listing; optional additional `images`.
- `DELETE /products/:id` — owner-only soft-hide of an active listing.

All protected endpoints use the HttpOnly access cookie. Browser requests must include credentials. Product expiry and availability are checked on the server; expired or out-of-stock products are excluded from public browsing.

## Administrator and farmer verification
- `GET /admin/overview` — administrator-only platform summary counts.
- `GET /admin/farmers?status=pending|verified|rejected|all&page=1&limit=20` — administrator-only paginated farmer review queue.
- `PATCH /admin/farmers/:id/verification` — administrator-only decision; JSON body `{ "status": "verified" | "rejected", "note": "optional review note" }`.

Public registration never accepts the admin role. Bootstrap the first administrator from the server directory with `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimum 14 characters) and `MONGODB_URI` set in the environment, then run `npm run admin:create`. The script refuses to promote an existing non-admin account and does not overwrite an existing admin.


## Agriculture news and subsidy notices
- `GET /news?category=fertilizer|subsidy|policy|notice|other` — public, paginated published notices only. Future notices and expired notices are not shown.
- `GET /news/admin` — administrator-only list of drafts and published notices.
- `POST /news` — administrator-only notice creation. Requires title, summary, category, source name, valid HTTPS source URL and publication date; optional expiry, full content and EN/SI/TA title/summary translations. Set `isPublished: true` to publish, otherwise it remains a draft.
- `PATCH /news/:id` — administrator-only update and publish/unpublish.
- `DELETE /news/:id` — administrator-only deletion.

Notices must link to a trustworthy source. The platform stores the source attribution and displays a direct link; administrators are responsible for checking the source's authenticity and keeping notice details current.
