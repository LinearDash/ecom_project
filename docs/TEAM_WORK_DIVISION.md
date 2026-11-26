# Paper & Pen: Team Work Division

Split **by layer** among three people. Each person owns a layer, can explain every file in it, and presents their sections of the project report.

| Person | Layer | One-line summary |
|---|---|---|
| **Smriti** | Frontend / UI | Everything the user sees and clicks: pages, components, styling, browser tests, screenshots |
| **Charu** | Backend / server logic | Server Actions, authentication and sessions, server-side validation, admin actions |
| **Susant** | Database, payment and testing | PostgreSQL schema and functions, SQL queries, eSewa integration, database tests |

```mermaid
flowchart LR
  subgraph Smriti[Smriti: Frontend]
    UI[Pages and components<br/>CSS]
  end
  subgraph Charu[Charu: Backend]
    SA[Server Actions<br/>Auth and sessions]
  end
  subgraph Susant[Susant: Data and payment]
    ST[store.js SQL]
    DB[(Neon PostgreSQL)]
    ES[eSewa integration]
  end
  UI -->|calls| SA
  SA -->|calls| ST
  ST --> DB
  UI -->|redirect| ES
  ES -->|callback| ST
```

**Handoffs between people** (agree on these, change them together):

| From → To | The contract |
|---|---|
| Smriti → Charu | Server Actions called by the UI: `authenticate(formData)`, `signOut()`, `placeOrder({items,name,phone,address,city,notes,requestId})`, `submitReview({productId,rating,comment})`, `saveProduct(formData)`, `deleteProduct(id)`, `updateOrderStatus(id,status)`. Each returns `{error}` or `{success}` / `{id}`. |
| Charu → Susant | Store methods in `lib/store.js`: `placeOrder`, `saveReview`, `reviews`, `orders`, `saveProduct`, `archiveProduct`, `setStatus`, `markPaid`, `account`. |
| Smriti ↔ Susant | The order shape the UI reads: `id, status, total, payment_status, phone, address, city, notes, order_items[]`. |

---

## 1. Smriti: Frontend / UI

### What she worked on

| Feature | Files |
|---|---|
| Home page and catalog (search, 4 category filters, sorting) | `app/page.jsx`, `components/catalog.jsx` |
| Product detail page | `app/products/[id]/page.jsx`, `components/product-image.jsx`, `components/add-to-cart.jsx` |
| Shopping bag | `components/cart-provider.jsx`, `components/cart-page.jsx`, `app/cart/page.jsx` |
| Header and navigation | `components/header.jsx`, `app/layout.jsx` |
| Sign in / register screen | `components/auth-form.jsx`, `app/login/page.jsx` |
| **Checkout form fields** (name, email, phone, address, city, notes) | `components/checkout-form.jsx`, `app/checkout/page.jsx` |
| **Reviews section** (star picker, review list, average) | `components/reviews.jsx` |
| Orders page (delivery details, paid/unpaid, "Pay with eSewa" button, success/failure messages) | `app/orders/page.jsx`, `components/order-list.jsx` |
| Admin dashboard screen | `components/admin-dashboard.jsx`, `app/admin/page.jsx` |
| Loading, error and not-found screens | `app/**/loading.jsx`, `app/error.jsx`, `app/not-found.jsx` |
| Styling and responsiveness | `app/globals.css` |
| Browser tests and screenshots | `tests/browser/store.spec.js`, `docs/screenshots/` |

### What she needs to know

- **Next.js App Router.** Files named `page.jsx` are routes. By default they are Server Components (run on the server, can read the database). Files that start with `"use client"` run in the browser and can hold state and handle clicks. Pages fetch data and pass it to client components as props.
- **Catalog filtering is client-side.** `catalog.jsx` keeps `category`, `query` and `sort` in `useState` and computes the visible list with `useMemo`. No server call when filtering.
- **The bag is browser-only.** `cart-provider.jsx` is a React context that saves items to `localStorage` under the key `paper-pen-bag-v1`. It only stores product IDs and quantities; prices and stock always come from the server, so the bag can't be used to change a price.
- **Checkout flow.** `checkout-form.jsx` reads all fields with `FormData`, creates one `requestId` (`crypto.randomUUID()`) per bag contents so a double click or retry doesn't create two orders, calls `placeOrder`, clears the bag, then navigates to `/checkout/pay/{orderId}`. Browser validation uses `required`, `minLength`, `maxLength` and a phone `pattern`. The server validates again, so this is for convenience, not security.
- **Reviews.** `reviews.jsx` receives `reviews` and `signedIn` from the product page. Signed-out visitors see a sign-in link. The star picker is five buttons with `aria-pressed`. After saving it calls `router.refresh()` to reload the list. Reviewer names are masked (first two letters of the email).
- **Styling rules.** Plain CSS in one file with CSS variables (`--ink`, `--line`, `--sand`, `--green`, `--white`). New forms reuse `.form-stack`, `.checkout-card`, `.message`, `.button`. The new `.form-row` (two-column row), `.reviews*`, `.stars`, `.rating-input` classes sit beside them, with a mobile rule at 768px.
- **Accessibility basics used:** labelled inputs, `role="alert"` / `role="status"` on messages, `aria-label` on star buttons and the rating `fieldset`.
- **Icons** come from `lucide-react`.

### Demo checklist

1. Home → search "pen", pick a category, change sorting.
2. Open a product → add to bag → quantity limited by stock.
3. Bag → change quantity, remove item.
4. Sign in → checkout → show the new fields and browser validation (leave the phone empty).
5. Product page → post a review → post again (updates the same review).
6. Resize the window to phone width.

### Likely viva questions

- *Why is part of the app a Server Component and part a Client Component?* Server Components read the database without sending code to the browser; client components are needed for state and events.
- *Where is the bag stored and what happens on another device?* `localStorage`; it does not follow the user.
- *Can a user edit the price in the bag?* No. Only IDs and quantities are stored and the server re-reads prices.
- *How do you stop a double-click placing two orders?* One `requestId` per checkout, enforced by a database unique constraint.

### Report sections she presents

§8 Major Features, §10 Website Screenshots, §11 browser tests (cases 19–21, 24, 26, 27), UI part of §6.

---

## 2. Charu: Backend / server logic

### What she worked on

| Feature | Files |
|---|---|
| All Server Actions (the server's API for the UI) | `app/actions.js` |
| Registration, login, password hashing, brute-force limit | `lib/accounts.js`, `lib/passwords.js` |
| Sessions and cookies | `lib/auth.js` |
| Reading data for pages (with preview fallback) | `lib/data.js`, `lib/db.js`, `lib/catalog.js` |
| **Checkout validation on the server** (phone, address, city, notes, items) | `placeOrder` in `app/actions.js` |
| **Review submission** | `submitReview` in `app/actions.js` |
| Admin-only actions | `requireAdmin`, `saveProduct`, `deleteProduct`, `updateOrderStatus` |
| Configuration | `.env.example`, `next.config.mjs`, `README.md` setup section |

### What she needs to know

- **Server Actions.** A file with `"use server"` exports async functions the browser can call like normal functions. Next.js turns each into a POST endpoint. Because the browser controls the arguments, **every action must authenticate and validate on its own**; the UI checks don't count.
- **Sessions.** On login a random 32-byte token is created. The browser gets it in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production) lasting 7 days. The database stores only `sha256(token)`, so a database leak doesn't leak usable sessions. `getAccount()` (cached per request) turns the cookie into a user; `getSessionHash()` gives the hash to pass into SQL.
- **Passwords.** `scrypt` with a random 16-byte salt, stored as `scrypt:salt:hash`. Verification uses `timingSafeEqual`.
- **Brute-force limit.** `login_attempts` counts attempts per email; more than 10 in 15 minutes returns "Too many attempts".
- **`placeOrder` flow.** Check user is signed in → trim and validate name, phone (`^\+?[0-9][0-9 -]{5,18}[0-9]$`), address (5–200), city (2–100), notes (≤ 300) → validate items (array, 1–100 lines, integer quantity 1–999) → call `store.placeOrder` → `revalidatePath`. Errors raised by SQL with code `P0001` (friendly messages such as "Not enough stock") are passed to the user; any other error becomes a generic message so internals never leak (`actionError`).
- **`submitReview`.** Signed in, integer rating 1–5, comment 1–1000 characters, then `store.saveReview`. Revalidates only that product's page.
- **Admin protection.** `requireAdmin()` throws if the user isn't an admin, and the SQL also checks `is_admin`, so protection exists in two places.
- **Preview mode.** With no `DATABASE_URL`, `lib/data.js` serves `demoProducts` so the catalog still works; accounts, orders and reviews need the database.
- **Next.js 16 note:** `params` and `searchParams` are Promises and must be awaited (see `app/products/[id]/page.jsx`).

### Demo checklist

1. Register a new account, then try the same email again (error).
2. Enter a wrong password 11 times (rate limit message).
3. Submit checkout with a bad phone number (server error even if the browser check is bypassed).
4. Sign in as a customer and open `/admin` (blocked), then as admin (allowed).
5. Make an account admin with the SQL in the README.

### Likely viva questions

- *Why store a hash of the session token?* A leaked database can't be used to impersonate users.
- *Why validate again on the server?* The browser can be bypassed; Server Actions are public endpoints.
- *Why scrypt?* It is slow and memory-hard on purpose, so guessing passwords offline is expensive.
- *Why does a generic error message hide database errors?* To avoid leaking table names or connection details.
- *How are admins protected?* Role check in the action and again inside SQL.

### Report sections she presents

§4.2 security requirements, §9.1 (server part), §9.3 (server part), §9.4 Authentication, §9.5 Admin, test cases 2–4, 10–12, 24.

---

## 3. Susant: Database, payment and testing

### What he worked on

| Feature | Files |
|---|---|
| Database schema, constraints, indexes, functions | `database/schema.sql` |
| Seed data (12 products) | `database/seed.sql`, `database/photo-products.json` |
| Upgrade scripts for existing databases | `database/upgrade-shipping-reviews.sql`, `database/upgrade-esewa.sql` |
| All SQL used by the app | `lib/store.js` |
| Database setup tool | `scripts/setup-database.mjs` |
| **eSewa payment integration** | `lib/esewa.js`, `app/checkout/pay/[id]/page.jsx`, `components/esewa-redirect.jsx`, `app/api/esewa/success/route.js`, `app/api/esewa/failure/route.js` |
| Database and business-rule tests | `tests/database.test.mjs` |
| ER diagram and database section of the report | `docs/PROJECT_REPORT.md` §7 |

### What he needs to know

**Database design** (details and ER diagram in the report §7)

- Tables: `users`, `sessions`, `login_attempts`, `products`, `orders`, `order_items`, `reviews`.
- `order_items` stores a **copy** of the product name and price at purchase time, so later price changes don't rewrite history.
- Products are **archived** (`active=false`), never deleted, because old orders point to them.
- Constraints worth naming: `unique(user_id, request_id)` on orders (no duplicate orders), `unique(order_id, product_id)`, `unique(product_id, user_id)` on reviews (one review each), `check` on price, stock, quantity, rating 1–5 and status values.
- Table access is revoked from `public`; only the server's database role can use them.

**`place_order` (the most important function)**

1. Finds the user from the session hash; rejects if missing.
2. Takes an advisory lock on `user + request_id` and returns the existing order if this request was already processed (idempotent).
3. Validates name, phone, address, city, notes and the items array.
4. Creates the order, then locks each product row with `for update`, **in ID order** (prevents deadlocks), checks stock, subtracts it and records the line with the database price.
5. If anything fails, the whole transaction rolls back, so stock is never half-changed.

**`set_order_status`:** admin only; only `pending` orders can change; cancelling restores stock once.

**Reviews SQL:** one `insert … on conflict (product_id, user_id) do update`, selecting from `products` with `active` and a valid session, so forged sessions and archived products insert nothing.

**eSewa integration (ePay v2, test environment)**

- *Start:* the pay page loads the order (only if it belongs to the signed-in user, is pending and unpaid), builds the fields and signs `total_amount, transaction_uuid, product_code` with HMAC-SHA256 (base64). `EsewaRedirect` auto-submits a POST form to eSewa. The amount comes from the order in the database, never from the browser.
- *Return:* `/api/esewa/success?data=<base64 JSON>`. The server decodes it, checks the signature in constant time, requires `status = COMPLETE`, then asks eSewa's status API to confirm, and only then calls `markPaid`, which sets `payment_status='paid'`, `payment_method='esewa'` and `payment_reference`.
- *Cancel or failure:* `/api/esewa/failure` goes back to `/orders` with an unpaid order and a pay button.
- *Configuration:* defaults are eSewa's public test values; production values go in `ESEWA_SECRET_KEY`, `ESEWA_PRODUCT_CODE`, `ESEWA_FORM_URL`, `ESEWA_STATUS_URL`, `SITE_URL`.
- *Test credentials:* eSewa ID `9806800001`, password `Nepal@123`, MPIN `1122`, OTP `123456`; product code `EPAYTEST`; secret `8gBm/:&EnhH.1/q`.
- *Verified:* a correctly signed request to eSewa's test server redirects to the payment page; a tampered signature returns HTTP 400.

**Tests.** `npm test` runs 18 tests on an in-memory PostgreSQL (PGlite) using the real `schema.sql` and `seed.sql`. They cover passwords, sessions, ordering, stock, concurrency, idempotency, permissions, cancellation, shipping details, `markPaid` and reviews.

**Live database note.** The Neon database also contains objects from outside this repo: columns `checkout_details` and `payment_method`, and a second `place_order(text,jsonb,text,uuid,jsonb)`. The app doesn't use them. Find out where they came from and keep `schema.sql` in line with the live database.

### Demo checklist

1. Run `npm test` (all 18 pass).
2. Show the tables in the Neon SQL editor and the ER diagram.
3. Run an order, then show the new `orders` row and the reduced `products.stock`.
4. Pay with the eSewa test account; show `payment_status='paid'` and `payment_reference` in the database.
5. Click *Cancel payment* on eSewa; the order stays unpaid.
6. Open `/api/esewa/success?data=abc`; the order is not marked paid.

### Likely viva questions

- *How do you stop two people buying the last item?* Row lock (`for update`) in one transaction; the second buyer waits and then fails the stock check.
- *Why lock products in ID order?* Two orders locking in different orders could deadlock.
- *What stops a fake "payment success" URL?* Signature check plus a direct confirmation from eSewa; the amount is also server-side.
- *Why snapshot the price in `order_items`?* So history doesn't change when prices change.
- *Why archive rather than delete products?* Foreign keys from past orders.
- *What does `on conflict do update` give you for reviews?* One review per user and product, editable by resubmitting.

### Report sections he presents

§5 (database, payment, test tools), §6 architecture, §7 ER diagram and database design, §9.1, §9.2 eSewa (with credentials), §9.6, §11 Testing (cases 1, 5–18, 22, 23, 25, 28), §12 Challenges.

---

## Shared sections

| Section | Who |
|---|---|
| §1 Introduction, §2 Objectives, §3 Scope, §13 Conclusion, §14 References | Everyone reads; **Smriti** writes the final copy |
| §4 Requirements | Charu (security rows), Smriti (usability rows), Susant (integrity rows) |

## Before the practical exam

- Everyone runs the whole app once (`npm install`, `.env.local` with `DATABASE_URL`, `npm run dev`) and walks through the full path: browse → bag → sign in → checkout → eSewa → orders → review.
- Each person practises the demo checklist for their layer and the viva questions above.
- Anyone should be able to answer "how does an order get from the browser to the database?" in one minute: **checkout form → `placeOrder` Server Action → `store.placeOrder` → `place_order` SQL function → order and stock updated → redirect to eSewa → verified callback → `markPaid`.**
