# Paper & Pen: Stationery E-Commerce Website
### Project Report

| | |
|---|---|
| **Project** | Paper & Pen, an online stationery store |
| **Stack** | Next.js 16 (App Router), React 19, JavaScript, plain CSS, Neon PostgreSQL |
| **Payment** | eSewa ePay v2 (test / UAT environment) |
| **Date** | November 2026 |

> Diagrams are written in Mermaid. They render on GitHub, GitLab and in VS Code (Markdown Preview Mermaid extension). Screenshots are in `docs/screenshots/`.

---

## 1. Introduction and Background

Paper & Pen is a full-stack e-commerce website that sells everyday stationery (notebooks, writing tools, desk essentials and art supplies). Customers browse a catalog, keep items in a shopping bag, register, check out with delivery details, pay through eSewa, and review products. An administrator manages products, stock and orders.

Online shopping in Nepal is increasingly paid for through digital wallets, and eSewa is the most widely used. The project shows how a small store can be built end to end: a server-rendered UI, a relational database, secure sessions, a payment gateway and automated tests.

## 2. Problem Statement and Objectives

**Problem.** Small stationery shops often rely on walk-in sales or chat-based ordering. This causes inaccurate stock counts, manual order tracking, no payment confirmation and no customer feedback.

**Objectives**

1. Provide a searchable, filterable product catalog with individual product pages.
2. Let customers register, sign in and place orders with delivery details (name, contact number, address, city, notes).
3. Accept payment through the eSewa test gateway and verify it on the server.
4. Keep stock accurate under concurrent purchases (no overselling).
5. Let customers leave one rating and review per product.
6. Give admins a dashboard for products, inventory and order status.
7. Protect data: hashed passwords, server-side sessions, parameterised SQL, role checks.
8. Verify behaviour with automated database and browser tests.

## 3. Project Scope and Limitations

**In scope:** catalog, search/filter/sort, persistent shopping bag, accounts and sessions, checkout with shipping details, eSewa test payment, order history, product reviews, admin dashboard, database setup scripts, tests.

**Limitations**

- Payment runs against eSewa's **test** environment only; no real money moves. Going live needs a merchant product code and secret key from eSewa (set through environment variables).
- Prices are whole Nepalese rupees (NPR). No taxes, shipping fees or coupons.
- No email verification, password reset, or order e-mails.
- No refunds. Cancelling an order restores stock, but a paid order would have to be refunded manually in eSewa.
- Reviews are open to any signed-in customer (not restricted to verified buyers), one per product, no moderation queue.
- The bag lives in the browser (`localStorage`); it is not synced between devices.
- Single currency, single language (English).

## 4. Functional and Non-Functional Requirements

### 4.1 Functional requirements

| ID | Requirement |
|----|-------------|
| FR1 | Visitors can browse, search by name, filter by category and sort products. |
| FR2 | Each product has a detail page with price, description and stock. |
| FR3 | Users can add/remove items and change quantities; stock limits are enforced. |
| FR4 | Users can register, sign in and sign out with email and password. |
| FR5 | Checkout requires sign-in and collects name, contact number, delivery address, city and optional notes. |
| FR6 | After checkout the user is sent to eSewa to pay; the server verifies the result before marking the order paid. |
| FR7 | Customers see their own orders with items, totals, status, payment status and delivery details. |
| FR8 | Signed-in customers can rate (1–5 stars) and review a product; everyone can read reviews. |
| FR9 | Admins can create, edit and archive products, edit stock, view all orders, and complete or cancel pending orders. |
| FR10 | Cancelling a pending order restores stock exactly once. |

### 4.2 Non-functional requirements

| Category | Requirement | How it is met |
|---|---|---|
| Security | Passwords never stored in plain text | scrypt with a random 16-byte salt |
| Security | Session tokens not recoverable from the DB | Only the SHA-256 hash is stored; cookie is `HttpOnly`, `SameSite=Lax`, `Secure` in production |
| Security | No SQL injection | Parameterised queries only |
| Security | Brute-force resistance | 10 login attempts per email per 15 minutes |
| Security | Payment cannot be forged | HMAC-SHA256 signature check plus a server-to-server status check with eSewa |
| Integrity | No overselling, no duplicate orders | Row locks in a transaction; idempotent request ID per checkout |
| Performance | Fast pages | Server Components, minimal client JavaScript |
| Usability | Works on phone and desktop | Responsive CSS, accessible labels and ARIA roles |
| Maintainability | Small, readable codebase | Plain JavaScript, one SQL schema file, shared store module |

## 5. Technologies, Frameworks and Tools Used

| Area | Tool | Purpose |
|---|---|---|
| Framework | Next.js 16.3 (App Router) | Routing, Server Components, Server Actions, Route Handlers |
| UI | React 19.3, plain CSS, lucide-react icons | Interface |
| Language | JavaScript (ES modules) | Whole project |
| Database | Neon (serverless PostgreSQL) via `@neondatabase/serverless` | Persistent data |
| Payment | eSewa ePay v2 (UAT) | Online payment |
| Crypto | Node `crypto` (scrypt, SHA-256, HMAC) | Passwords, sessions, payment signatures |
| Testing | Node test runner + PGlite (in-memory Postgres), Playwright | Database and browser tests |
| Quality | ESLint, Prettier | Linting and formatting |
| Other | Git, VS Code, Chromium | Development |

## 6. System Architecture and Design

The browser never talks to the database. All reads and writes go through the Next.js server, which holds the connection string and the eSewa secret.

```mermaid
flowchart LR
  B[Browser<br/>React UI] -->|page request| S[Next.js server<br/>Server Components]
  B -->|form submit| A[Server Actions<br/>placeOrder, submitReview, ...]
  B -->|redirect with data| R[Route Handlers<br/>/api/esewa/success, failure]
  S --> L[lib/store.js<br/>parameterised SQL]
  A --> L
  R --> L
  L --> N[(Neon PostgreSQL)]
  A -. signed form .-> E[eSewa test portal]
  B -->|POST signed form| E
  E -->|redirect + signed data| R
  R -->|status check| E
```

**Folder layout**

| Path | Role |
|---|---|
| `app/` | Pages (`page.jsx`), Server Actions (`actions.js`), route handlers (`api/esewa/*`) |
| `components/` | UI: catalog, cart, checkout form, reviews, order list, admin dashboard |
| `lib/` | `store.js` (SQL), `db.js` (Neon), `auth.js`, `accounts.js`, `passwords.js`, `esewa.js` |
| `database/` | `schema.sql`, `seed.sql`, upgrade scripts |
| `tests/` | Database tests and Playwright browser tests |

**Design decisions**

- *Server-first:* data pages are Server Components, so no API layer is needed for reads.
- *Business rules live in the database:* `place_order` and `set_order_status` are PL/pgSQL functions, so rules hold no matter which code calls them.
- *Idempotent checkout:* the browser sends a unique request ID; a retry returns the same order rather than creating another.

## 7. ER Diagram and Database Design

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : has
  USERS ||--o{ ORDERS : places
  USERS ||--o{ REVIEWS : writes
  ORDERS ||--|{ ORDER_ITEMS : contains
  PRODUCTS ||--o{ ORDER_ITEMS : "sold as"
  PRODUCTS ||--o{ REVIEWS : receives

  USERS {
    uuid id PK
    text email UK
    text password_hash
    text role "customer or admin"
    timestamptz created_at
  }
  SESSIONS {
    text token_hash PK
    uuid user_id FK
    timestamptz expires_at
  }
  LOGIN_ATTEMPTS {
    text email PK
    int attempts
    timestamptz window_started
  }
  PRODUCTS {
    uuid id PK
    text name
    text description
    text category
    int price "NPR"
    int stock
    text image_url
    bool active
  }
  ORDERS {
    uuid id PK
    uuid user_id FK
    text customer_name
    text email
    text phone
    text address
    text city
    text notes
    text status "pending, completed, cancelled"
    text payment_status "unpaid or paid"
    text payment_method "demo, cod or esewa"
    text payment_reference "eSewa reference"
    bigint total
    uuid request_id "unique with user_id"
  }
  ORDER_ITEMS {
    uuid id PK
    uuid order_id FK
    uuid product_id FK
    text product_name "snapshot"
    int price "snapshot"
    int quantity
  }
  REVIEWS {
    uuid id PK
    uuid product_id FK
    uuid user_id FK
    int rating "1 to 5"
    text comment
    timestamptz created_at
  }
```

**Key design points**

- `order_items` stores a **snapshot** of product name and price, so history is unaffected by later edits.
- Products are **archived** (`active = false`), never deleted, so old orders stay valid.
- `unique(user_id, request_id)` on `orders` gives idempotent checkout; `unique(order_id, product_id)` prevents duplicate lines.
- `unique(product_id, user_id)` on `reviews` enforces one review per customer per product.
- `CHECK` constraints guard ranges (price, stock, quantity, rating 1–5, status values, text lengths).
- Foreign keys and indexes on `sessions.user_id`, `orders.user_id`, `order_items.order_id/product_id`, `reviews.product_id`.
- All tables have access revoked from `public`; only the server's database role can use them.

**Database functions**

| Function | Purpose |
|---|---|
| `session_user_id(token_hash)` | Maps a valid, unexpired session to a user |
| `is_admin(token_hash)` | Admin check used inside SQL |
| `place_order(...)` | Validates shipping and items, locks products in ID order, checks stock, decrements stock, writes order and items atomically |
| `set_order_status(...)` | Admin-only; completes or cancels; cancellation restores stock once |
| `visible_orders(token_hash)` | Returns only the caller's orders (or all, for admins) |

## 8. Major Features and Functionalities

1. **Catalog:** 12 seeded products, name search, 4 categories, featured/name/price sorting.
2. **Product page:** image, price, stock, quantity picker, add to bag, reviews.
3. **Shopping bag:** persistent in the browser; quantity limited by stock.
4. **Accounts:** register/sign in/sign out; admin role set in the database.
5. **Checkout:** full name, account email (read-only), contact number, delivery address, city, optional notes.
6. **eSewa payment:** signed redirect to the test portal, server-side verification, paid status on the order.
7. **Orders:** history with items, totals, delivery details, status, payment status and a "Pay with eSewa" button for unpaid pending orders.
8. **Reviews:** star rating and comment; average rating; edit by resubmitting; reviewer shown masked.
9. **Admin dashboard:** product CRUD (archive instead of delete), stock, all orders, complete/cancel.

## 9. Implementation Details

### 9.1 Checkout and order placement

`components/checkout-form.jsx` collects the fields and calls the `placeOrder` Server Action (`app/actions.js`). The action checks the session, validates every field again on the server (phone pattern, address 5–200 characters, city 2–100, notes ≤ 300) and calls `store.placeOrder`, which runs the `place_order` SQL function. The function re-validates, locks each product row (`for update`, in ID order to avoid deadlocks), checks stock, decrements it, and records the order with database-side prices. Any failure rolls back the whole transaction.

### 9.2 eSewa integration (ePay v2)

```mermaid
sequenceDiagram
  participant C as Customer browser
  participant N as Next.js server
  participant E as eSewa test portal
  participant D as Neon DB
  C->>N: Place order (checkout form)
  N->>D: place_order() → order (unpaid)
  N-->>C: redirect /checkout/pay/{orderId}
  C->>N: GET pay page
  N->>N: sign fields with HMAC-SHA256
  N-->>C: auto-submitting form
  C->>E: POST signed form
  E->>C: login + OTP, confirm payment
  E-->>C: redirect /api/esewa/success?data=base64
  C->>N: GET success?data=...
  N->>N: verify signature
  N->>E: status check (transaction_uuid, total_amount)
  E-->>N: status COMPLETE
  N->>D: markPaid(orderId, ref_id)
  N-->>C: redirect /orders?payment=success
```

Implementation (`lib/esewa.js`, `app/checkout/pay/[id]/page.jsx`, `app/api/esewa/*`):

- **Request:** the form carries `amount`, `tax_amount`, `total_amount`, `transaction_uuid` (the order ID), `product_code`, `product_service_charge`, `product_delivery_charge`, `success_url`, `failure_url`, `signed_field_names` and `signature`.
- **Signature:** `base64(HMAC-SHA256(secret, "total_amount=…,transaction_uuid=…,product_code=…"))`. The amount always comes from the order row in the database, never from the browser.
- **Ownership:** the pay page only loads orders belonging to the signed-in user.
- **Verification:** on return, the server decodes `data`, checks its signature in constant time, requires `status = COMPLETE`, then confirms with eSewa's status API before `markPaid` runs. A forged `data` value cannot mark an order paid.
- **Failure/cancel:** `/api/esewa/failure` sends the user back to `/orders`, where the order stays unpaid with a "Pay with eSewa" button.
- **Verified against eSewa:** posting a correctly signed form to the test server returns a redirect to the payment page; a tampered signature returns HTTP 400.

#### eSewa test credentials

These are eSewa's public sandbox values from the eSewa developer documentation (<https://developer.esewa.com.np>). They work only on the test portal and are not real accounts.

| Item | Value |
|---|---|
| Payment form URL | `https://rc-epay.esewa.com.np/api/epay/main/v2/form` |
| Status check URL | `https://rc.esewa.com.np/api/epay/transaction/status/` |
| Merchant / product code | `EPAYTEST` |
| Secret key | `8gBm/:&EnhH.1/q` |
| Test eSewa ID | `9806800001` (also `9806800002` to `9806800005`) |
| Password | `Nepal@123` |
| MPIN | `1122` |
| OTP / verification token | `123456` |

**How to run a test payment:** add products to the bag → sign in → fill checkout → *Continue to eSewa* → on the eSewa page enter ID `9806800001` and password `Nepal@123` (solve the reCAPTCHA) → enter OTP `123456` and MPIN `1122` → confirm. You land on *My orders* with "Payment received" and the order marked **Paid via eSewa**.

> eSewa's sandbox is shared and occasionally changes or resets these values. If a login is refused, check the current values on the developer site above. The two secrets are safe to commit because they are public test values; production keys must go in environment variables (`ESEWA_SECRET_KEY`, `ESEWA_PRODUCT_CODE`, `ESEWA_FORM_URL`, `ESEWA_STATUS_URL`, `SITE_URL`).

### 9.3 Reviews

`components/reviews.jsx` shows the list and a star-picker form. `submitReview` (Server Action) checks the session, rating 1–5 and comment length ≤ 1000, then `store.saveReview` runs a single `insert … on conflict (product_id, user_id) do update`, so a customer has one review per product that they can edit. The insert selects from `products` with `active` and a valid `session_user_id`, so forged sessions and archived products are rejected in SQL.

### 9.4 Authentication and sessions

Passwords are hashed with scrypt and a per-user salt. Login creates a random 32-byte token; only its SHA-256 hash is stored in `sessions`; the raw token goes in an `HttpOnly` cookie valid for 7 days. Each request resolves the user through `session_user_id()`.

### 9.5 Admin

`requireAdmin()` guards every admin Server Action, and the SQL (`is_admin`) checks again. Products are archived instead of deleted. Order status changes are final and go through `set_order_status`.

### 9.6 Database upgrades

New databases use `database/schema.sql`. Existing databases are upgraded with `database/upgrade-shipping-reviews.sql` (shipping fields, reviews) and `database/upgrade-esewa.sql` (payment columns).

## 10. Website Screenshots

| Page | Screenshot |
|---|---|
| Home / catalog | ![Home](screenshots/01-home.png) |
| Product detail with reviews | ![Product](screenshots/02-product-reviews.png) |
| Sign in / register | ![Login](screenshots/03-login.png) |
| Shopping bag | ![Cart](screenshots/04-cart.png) |
| eSewa test portal (payment sign-in) | ![eSewa](screenshots/07-esewa-test-portal.png) |

**To add before submission** (these pages need a signed-in account, so capture them yourself while demonstrating): save as the filenames below and uncomment the lines.

<!--
| Checkout with delivery details | ![Checkout](screenshots/05-checkout.png) |
| Review form and posted reviews | ![Reviews](screenshots/06-review-posted.png) |
| eSewa OTP / confirm step | ![eSewa OTP](screenshots/08-esewa-confirm.png) |
| Orders: paid via eSewa | ![Orders](screenshots/09-orders-paid.png) |
| Admin dashboard | ![Admin](screenshots/10-admin.png) |
-->

## 11. Testing and Test Cases

**Automated:** `npm test` runs 18 database tests against an in-memory PostgreSQL (PGlite) using the real `schema.sql` and `seed.sql`. `npx playwright test` runs 4 browser tests (catalog, cart, protected routes, desktop/mobile layout). `npm run lint` runs ESLint. Latest run: **18 / 18 database tests pass, lint clean, production build succeeds.** The Playwright tests need the app running on port 3000 and were not re-run after the latest changes; run them before the exam and update rows 19–21.

| # | Test case | Expected result | Type | Result |
|---|---|---|---|---|
| 1 | Password hashing | Salted, verifies correct, rejects wrong | Auto | Pass |
| 2 | Signup | Email normalised, customer role, only token hash stored | Auto | Pass |
| 3 | Invalid credentials / 11th attempt | Error, then "Too many attempts" | Auto | Pass |
| 4 | Expired / forged session | No account, cannot order | Auto | Pass |
| 5 | Place order | DB prices used, stock reduced | Auto | Pass |
| 6 | Retry with same request ID | Same order, stock reduced once | Auto | Pass |
| 7 | Insufficient stock | Whole order rolled back | Auto | Pass |
| 8 | Two buyers, last unit | Second buyer rejected | Auto | Pass |
| 9 | Zero/negative/fractional/duplicate quantity | Rejected | Auto | Pass |
| 10 | Order visibility | Customers see only own; admin sees all | Auto | Pass |
| 11 | Customer tries admin actions | Denied | Auto | Pass |
| 12 | Admin creates/edits/archives product | Allowed | Auto | Pass |
| 13 | Cancel order | Stock restored once; cannot reopen | Auto | Pass |
| 14 | Complete then cancel | Rejected | Auto | Pass |
| 15 | Archived product in old order | History kept, cancel restores stock | Auto | Pass |
| 16 | Shipping details saved; phone "abc" | Saved; invalid phone rejected | Auto | Pass |
| 17 | `markPaid` | Order becomes paid with eSewa reference | Auto | Pass |
| 18 | Reviews | One per user per product, editable; forged session and rating 9 rejected | Auto | Pass |
| 19 | Search / filter / sort | Correct products shown | Browser | Re-run |
| 20 | Bag persists, stock limit, login required | As described | Browser | Re-run |
| 21 | Protected routes when signed out | Redirect to sign-in | Browser | Re-run |
| 22 | eSewa request with valid signature | Redirect to payment page | Manual (curl) | Pass |
| 23 | eSewa request with tampered signature | HTTP 400 | Manual (curl) | Pass |

**Manual test script for the demo** (cases 24–28; fill in on the day):

| # | Steps | Expected | Result |
|---|---|---|---|
| 24 | Checkout with empty phone | Browser blocks submit | |
| 25 | Checkout, pay with `9806800001` / `Nepal@123` / OTP `123456` | Order shows *Paid via eSewa* | |
| 26 | Click *Cancel payment* on eSewa | "Payment was not completed"; order unpaid, *Pay with eSewa* button visible | |
| 27 | Post a review, post again | One review, text updated | |
| 28 | Open `/api/esewa/success?data=abc` | Redirected to *Payment was not completed*; order not marked paid | |

## 12. Challenges Faced

| Challenge | Solution |
|---|---|
| Preventing overselling with simultaneous buyers | Row locks (`for update`) inside one transaction, in stable ID order to avoid deadlocks |
| Double-clicks or retries creating duplicate orders | Per-checkout request ID with a unique constraint and an advisory lock |
| Trusting the payment result | Never trust the redirect alone: verify the HMAC signature and confirm with eSewa's status API |
| Amount tampering | Amount read from the order in the database and signed on the server |
| eSewa returns amounts such as `1,500.0` | Normalise the value before the status check |
| Callback URL needs the right host | `SITE_URL` env var, falling back to the request's host and protocol |
| Changing a function signature on a live database | Wrote separate, transactional upgrade scripts; tested them against the previous schema |
| Next.js 16 differs from older versions | Read the bundled docs in `node_modules/next/dist/docs` before writing code |
| Keeping the database private | Server-only connection string, neon HTTP driver, no browser access |

## 13. Conclusion and Future Enhancements

Paper & Pen delivers the full shopping journey: browse, register, check out with delivery details, pay through eSewa, and review products, with an admin back office. Stock and payment integrity are enforced in the database and verified with the payment provider rather than trusted from the browser. The test suite covers the main business rules.

**Future enhancements**

- Move to eSewa production credentials; add Khalti and cash on delivery.
- Handle eSewa refunds and automatically cancel unpaid orders after a timeout.
- Email verification, password reset, order confirmation emails.
- Verified-buyer badge and moderation for reviews; review editing history.
- Delivery fees by city, discount codes, wishlist.
- Server-side shopping bag synced between devices.
- Pagination, full-text search, image uploads.
- Admin analytics (sales, top products, low-stock alerts).
- End-to-end browser test of the payment flow with a mocked gateway.

## 14. References

1. Next.js documentation (bundled version): `node_modules/next/dist/docs/` and <https://nextjs.org/docs>
2. React documentation: <https://react.dev>
3. Neon documentation: <https://neon.com/docs>
4. PostgreSQL documentation (constraints, PL/pgSQL, row locking): <https://www.postgresql.org/docs/>
5. eSewa Developer Documentation, ePay v2 and test credentials: <https://developer.esewa.com.np>
6. Node.js `crypto` module (scrypt, HMAC, timingSafeEqual): <https://nodejs.org/api/crypto.html>
7. PGlite (in-memory PostgreSQL used in tests): <https://pglite.dev>
8. Playwright: <https://playwright.dev>
9. lucide-react icons: <https://lucide.dev>
10. OWASP Cheat Sheets (password storage, session management): <https://cheatsheetseries.owasp.org>
