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
- `GET /products` — list available, in-stock, unexpired products from verified farmers, including each farmer’s average verified-order rating and review count.
  - Query: `page`, `limit`, `q` (search title, description, category or district; max 80 characters), `category` (case-insensitive exact match), `district` (case-insensitive partial match), `farmer`, `customerType=retail|wholesale`, `minPrice`, `maxPrice`, `minStock`, `sort=newest|price_asc|price_desc|freshest`.
  - Search text is escaped before building regular expressions. Price ranges and minimum stock are validated; page size is capped at 40. The `freshest` sort shows products with the nearest freshness date first.
  - Each result includes the farmer's verified-order review average and count. The frontend labels farmers with at least three reviews and a 4.5+ average as “Highly rated farmer”; this is a transparent review-based signal, not an AI-generated or personalized recommendation. Buyers can also compare up to three listings side by side by category, district, farmer rating, retail/wholesale prices, minimum wholesale quantity, stock and freshness date.
- `GET /products/mine` — farmer-only paginated listing inventory, including hidden and expired listings; optional `page`, `limit`, `status` filters and summary counts.
- `GET /products/:id` — retrieve one available product.
- `POST /products` — farmer-only listing creation. Multipart form fields plus one or more `images` files (JPG, PNG or WebP; max 5 files, 5 MB each). Farmer profile must be verified.
- `PATCH /products/:id` — owner-only update of listing details and optional additional `images`; stock quantity is intentionally excluded so stock changes always use the audited inventory endpoint.
- `PATCH /products/:id/inventory` — owner-only stock adjustment. JSON body: `{ "stockQuantity": 25, "lowStockThreshold": 5, "reason": "restock", "note": "New harvest" }`. `stockQuantity` and threshold must be whole non-negative numbers; reason is `restock|correction|damaged|other`; note is optional and max 200 characters. Updates are conditional on the previously read stock quantity to prevent stale concurrent adjustments. Changes record previous/new quantities, delta, reason, note and timestamp. The latest 50 stock movements are retained per product. Setting stock to zero marks an unexpired available listing sold out; adding stock to an unexpired sold-out listing makes it available again. Hidden/draft listings are not automatically published. `GET /products/mine` includes each listing’s `lowStockThreshold` and `inventoryHistory`, plus a `summary.lowStock` count. Low stock means quantity is at or below the configured threshold (default 5).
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


## Agrarian service and distribution centers
- `GET /centers?district=Trincomalee` — public active center directory; each record includes GeoJSON coordinates as [longitude, latitude], address, district, optional phone, opening hours, stock notice and official source.
- `GET /centers/admin` — administrator-only directory including archived records.
- `POST /centers` — administrator-only create. Requires name, district, address and valid GeoJSON longitude/latitude coordinates; optional contact, hours, stock notice and HTTPS official source.
- `PATCH /centers/:id` — administrator-only update using the same validated fields.
- `DELETE /centers/:id` — administrator-only archive (soft disable); archived locations are hidden from public results.

Only locations verified by an administrator should be entered. Do not publish guessed coordinates, unconfirmed phone numbers, opening hours or fertilizer stock. Stock notices should be checked and updated regularly.


## Crop Doctor ML service
- `GET http://localhost:8001/health` — service health and model readiness.
- `POST http://localhost:8001/api/v1/crop-diagnosis` — multipart image field `file`; accepts JPG, PNG or WebP, max 8 MB by default.
- The service validates image type, size and dimensions. It returns HTTP 503 until a licensed, evaluated crop-disease model and inference adapter are installed. It never returns placeholder predictions.
- Configure the frontend with `VITE_ML_API_URL` and the ML service CORS allowlist with `CLIENT_URL`.
- Run locally from `ml-service`: `python -m venv .venv`, install `requirements.txt`, then `uvicorn app.main:app --reload --port 8001`.

Crop image analysis is advisory only. Disease predictions and treatment guidance must not be enabled until model performance is evaluated for supported crops and local conditions.


## Crop Doctor model
- Model: [amritrajbhagat31/plant-disease-vit](https://huggingface.co/amritrajbhagat31/plant-disease-vit), Vision Transformer (ViT-B/16), 38 classes across 14 crops, MIT license.
- The model card reports 99.1% top-1 on PlantVillage and 69.1% top-1 / 97.0% top-5 on a 236-image PlantDoc field test with test-time augmentation. These are the model author's reported benchmark results, not AgriConnect's own evaluation.
- The ML service downloads the ONNX artifact from the model repository on first load and uses CPU inference. Configure `MODEL_REPO_ID`, `MODEL_REVISION` (pinned to `78f9620`), `MODEL_FILENAME`, and `MODEL_LABELS_PATH`. The visible model card documents preprocessing and the ONNX artifact, but does not publish the ordered 38-class list. Keep `MODEL_LABELS_CONFIRMED=false` until the checkpoint class order is independently verified.
- `MODEL_LABELS_CONFIRMED` defaults to `false`. Keep it false until the operator verifies that the label order in `ml-service/app/labels.json` exactly matches the model's output order. The 38-class list is a candidate PlantVillage label map, not independent proof of the artifact's class ordering.
- The model's scores are not calibrated probabilities. The service reports them as model scores, includes alternative classes, and flags lower-scoring outputs for review.
- This model is not validated for Sri Lankan farms, all local cultivars, or all crop diseases. Do not use it alone to choose crop treatments or pesticides. Obtain confirmation from a qualified agricultural extension officer.

## Notifications
- `GET /notifications?page=1&limit=20` — authenticated user's latest notifications, unread count and pagination metadata.
- `PATCH /notifications/:id/read` — mark one owned notification as read.
- `PATCH /notifications/read-all` — mark all of the authenticated user's unread notifications as read.
- Notifications are created for new orders, order status and delivery updates, auction bids, verified reviews and farmer verification decisions. The inbox is persistent in MongoDB; the frontend refreshes it periodically while signed in. Browser push, email and SMS are not enabled.

## Farmer reviews
- `POST /reviews` — customer-only review creation. JSON: `{ "orderId": "...", "rating": 5, "comment": "optional" }`. Only the customer who owns a completed, single-farmer order may submit a review; ratings are whole numbers from 1 to 5 and comments are limited to 1,000 characters.
- `GET /reviews/mine` — authenticated customer review history, used to prevent duplicate review prompts in the interface.
- `GET /reviews/farmer/:farmerId` — public summary and latest 30 reviews for an active, verified farmer. Reviewer names, ratings and comments are shown; private account details are not exposed.
- A unique database index enforces one review per order/customer. The API rejects pending, cancelled, incomplete, or other customers' orders.

## Orders (initial single-listing checkout)
- `POST /orders` — customer-only order creation. JSON: `{ "productId": "...", "quantity": 5, "fulfillmentMethod": "farm_pickup|delivery", "paymentMethod": "farm_pickup|cash_on_delivery", "pickupNote": "optional" }`. One product per order; stock is decremented within a MongoDB transaction.
- `GET /orders/mine` — authenticated customer's latest 50 orders.
- `GET /orders/farmer` — farmer's latest 50 orders.
- `GET /orders/farmer/summary` — farmer-only aggregate order counts, non-cancelled order value, completed order value, recorded paid amount, pending payment value and monthly completed-order values for the latest six months. Payment value is counted as received only when `paymentStatus` is `paid`; cash collection is not automatically verified.
- Each order includes `statusHistory`, a timestamped audit trail showing the status, actor role and event note. Both buyer and farmer views display the order activity timeline.
- `PATCH /orders/:id/delivery` — owning farmer can update delivery provider/contact, tracking reference, estimated delivery time and note for confirmed or in-transit delivery orders. Details are visible to the buyer.
- `PATCH /orders/:id/status` — customer may cancel pending orders; the owning farmer may confirm, mark ready/in transit, or cancel pending/confirmed orders. Cancellation restores stock transactionally.
- Payment is recorded as pending. PayHere is not enabled and no payment is captured. Farm pickup uses payment at pickup; delivery uses cash on delivery.
- MongoDB must support transactions (for example, an Atlas replica set). Multi-item carts, automated courier assignment, live GPS tracking, refunds and payment gateway integration are not implemented. Delivery details are manually entered by the farmer; the platform does not verify courier services or tracking references.

## Live bidding
- `GET /bids` — public list of scheduled, live and ended auctions. The API advances scheduled auctions when their start time arrives and marks expired auctions ended. Returns current price, minimum increment, bid count/history amounts, farmer and product summary, and highest bidder's display name.
- `GET /bids/mine` — verified farmer's own auction list.
- `POST /bids` — verified farmer-only auction creation. JSON: `{ "productId": "...", "title": "Harvest lot", "quantity": 20, "startingPrice": 100, "minimumIncrement": 10, "startsAt": "ISO date", "endsAt": "ISO date" }`. Bid amounts are per unit. Product must belong to the farmer, be available/in stock, and remain fresh beyond the auction end. Auctions may run for at most 14 days.
- `POST /bids/:id/award` — owning farmer confirms the highest bidder after an auction ends.
- `POST /bids/:id/checkout` — confirmed highest bidder creates one order at the winning per-unit bid price. The auction quantity is checked against current stock and decremented transactionally. Payment remains pending for farm pickup or cash on delivery.
- `POST /bids/:id/bids` — customer-only bid. JSON: `{ "amount": 120 }`. The server checks auction state, self-bidding, current product availability and minimum increment; a conditional atomic update prevents two bids from both winning against the same current price.
- `PATCH /bids/:id/cancel` — owning farmer may cancel a scheduled/live auction only while it has no bids.
- Bid history exposes amounts and timestamps, not bidder account identifiers. Only the highest bidder's display name is returned.
- Auction quantity is not reserved during bidding. After the auction ends, the owning farmer must confirm the highest bidder. The confirmed winner can create one order at the final per-unit bid price; stock is validated and decremented transactionally at checkout. Payment is still pending and must be collected through farm pickup or cash on delivery. Auctions do not guarantee delivery or collect online payment. Farmers should avoid listing the same stock for simultaneous auction and ordinary sale.

## Customer saved produce (wishlist)
- `GET /saved-products` — customer-only saved list, newest first; includes current listing availability so expired, hidden, sold-out or unverified-farmer listings remain identifiable as unavailable.
- `POST /saved-products/:productId` — customer-only save action. Only active, in-stock, unexpired listings from verified active farmers can be newly saved. Repeating the same save is idempotent.
- `DELETE /saved-products/:productId` — customer-only remove action; only the signed-in customer's saved record is affected.
- A unique customer/product index prevents duplicate saves. Farmers and administrators cannot use customer wishlist endpoints, and customers cannot save their own listings.

## Saved produce price and stock alerts
- Saved products support independent `priceAlertEnabled` and `stockAlertEnabled` preferences; both are enabled by default for new saves.
- `PATCH /api/saved-products/:productId/alerts` — customer-only; body requires boolean `price` and `stock` values. Only the signed-in customer's saved record can be changed.
- Price alerts are created when a farmer lowers either retail or wholesale price on an active listing. The notification includes the updated retail and wholesale prices.
- Back-in-stock alerts are created when an order cancellation restores a previously sold-out, unexpired listing to available stock. Only customers who saved the product and enabled stock alerts are notified.
- Alert notifications are stored in the existing in-app notification inbox and refresh through its polling cycle; they are not browser push, email or SMS messages.

## Farmer inventory management
- Farmers manage stock quantity and low-stock threshold from the Farmer Dashboard. A listing is flagged low-stock when quantity is less than or equal to its threshold; the default threshold is 5 units and can be changed per product.
- Stock adjustments require a reason and optionally accept a short note. The server retains the latest 50 stock movements per product for review.
- Inventory adjustments are separate from listing-detail edits. This prevents stock changes from bypassing movement history.
- Restocking a previously sold-out, unexpired listing makes it available again and triggers the existing saved-product stock alert for customers who enabled it. Expired, hidden or draft listings are not automatically republished.
