# 10 — Mobile-first rebuild of the frontend

Prepared 14 December 2026. The app was built desktop-first and then squeezed onto phones. This plan rebuilds the **frontend only**, phone first, with a laptop layout added on top, and cuts the menu from 17 items to 6.

## 1. What changes and what doesn't

| Part | Decision | Why |
|---|---|---|
| `backend/` (Laravel API) | **Keep as is** | The business rules live here: `StockLedger` with locked rows, permission gates, audit events, cents and centimetres. None of it depends on screen size. |
| `frontend/` (React) | **Rebuild** in a new folder, screen by screen | About 12,000 lines laid out for a sidebar, `DataTable` and side drawers. Making it responsive keeps the desktop structure on a small screen. |
| Offline rule from [09-PWA-GUIDE](09-PWA-GUIDE.md) | **Keep** | Screens may load offline; stock, sales and payments are never posted offline. Rolls are unique physical items, so an offline queue could sell the same roll twice. |

## 2. How we build it

1. **Freeze the old app.** Commit or stash the work in progress and tag it `v1-desktop`. Staff keep using it until the new one replaces it.
2. **New folder `frontend-v2/`** on its own port, pointing at the same `/api`. Both frontends run side by side during the move.
3. **Same stack as Duka Flow POS**, so the two projects work the same way and components can be copied between them:
   - React + TypeScript (Vite), Tailwind CSS v4
   - TanStack Router (file routes) + TanStack Query
   - Radix-based `ui/` parts: `sheet`, `dialog`, `select`, `button`, `input`
   - lucide icons
4. **Carry over without redesign** (logic, not layout): `api/types.ts`, `api/endpoints.ts`, `api/client.ts`, `lib/units.ts`, `lib/payments.ts`, `auth/useMe.ts`, `auth/useLivePermissions.ts`, `auth/useIdleLogout.ts`, `pwa/useOnline.ts`.
5. **When every screen has moved**, delete `frontend/`, rename `frontend-v2/` to `frontend/`, and update the README and Docker files.

## 3. Screen map: 17 menu items become 6

### Why the menu is too long

The owner sees 17 items in one flat list: Home · Sell · Day book · Custom orders · Products · On approval · Sewing · Customers · Reports · Rolls · Receive stock · Fabrics · Supplies · Suppliers · Users & roles · Audit log · My account.

[08-SALES-BOOK-FINDINGS](08-SALES-BOOK-FINDINGS.md) says about **95% of the work is counter sales of ready-made goods**, plus neighbouring shops buying on credit or on approval. Custom orders were 2–3 lines out of about 150. The features are justified; the menu just splits them into too many items:

- **Stock is spread over five items.** Fabrics and Rolls are one thing: a fabric is a design and rolls are the physical pieces of it (the Rolls page already filters by `fabric_id`). Receive stock is an action, not a place. Supplies is just another kind of stock.
- **Customers and On approval are the same people.** Goods on approval go to the trade customers whose debts are on the Customers page.
- **Custom orders and Sewing are both workroom work**, and neither is daily counter work.
- **Day book and Reports answer the same question** for one day and for any range.
- **Suppliers, Users & roles, Audit log and My account are setup screens**, opened rarely.

### The new map

| Item | Contains | Replaces | Who sees it |
|---|---|---|---|
| **Home** | Today's money, needs attention (orders due, low stock, goods out too long, debts) | Home | Everyone |
| **Sell** | Counter sale: basket, agreed prices, customer (Walk-in default), payments | Sell | `sell` |
| **Day book** | Today's sales, payments, expenses, cash count, voids; "Other dates" opens **Reports** | Day book, Reports | `sell`; Reports with `view_reports` |
| **Stock** | Tabs **Products · Fabric · Supplies**; a fabric opens its rolls; **+ Receive** button | Products, Fabrics, Rolls, Supplies, Receive stock | Everyone; Receive with `receive_stock` |
| **Customers** | Who owes (oldest first), goods out on approval, customer detail with history | Customers, On approval | `sell` |
| **Workroom** | Tabs **Sewing · Custom orders** | Sewing, Custom orders | `record_sewing`, `adjust_stock` or `sell` |
| *Settings* | Staff & roles · Suppliers · Audit log · My account | Users & roles, Suppliers, Audit log, My account | Each part by its permission; My account for everyone |

### Phone: bottom bar

```
 Home   Day book   ( Sell )   Stock   More
```

- **Sell** is the raised centre button, as in Duka Flow.
- **More** opens a list: Customers, Workroom, Reports, Settings, filtered by role.
- A tailor without `sell` sees Home · Workroom · Stock · More; the bar is built from the permissions the API sends.

### Laptop: sidebar

From the `lg` breakpoint the bottom bar becomes a sidebar with the same 6 items plus Settings at the bottom. Lists become two panes (list left, detail right). Reports and Audit log may use real tables there.

### Screen rules

- Design each screen at **390 px wide** first; the laptop layout is added afterwards.
- Lists are **cards**, not tables.
- Forms are **full-screen pages or bottom sheets**, not side drawers.
- Tap targets are at least **44 px**. Money and quantities use large, readable numbers.
- One main action per screen, at the bottom within thumb reach.

## 4. Things to decide with Mum

- [ ] **Supplies:** does anyone actually count hooks, tape and lining? If not, drop the tab (the backend can stay).
- [ ] **Roles:** are three fixed roles enough (Owner, Cashier, Tailor)? If so, hide the custom role and permission editor (`RolePermissionsPanel`) in Settings and keep the backend gates.
- [ ] **Superadmin:** is anyone besides Mum overseeing the shop? If not, the superadmin oversight dashboard can wait.

## 5. Phases: the full rebuild in 4 weeks

Onboarding waits for the rebuild: staff start on the new app, never the old one. Each week ends with its screens working on a real phone and on the counter computer, against the real API.

**The rule:** screens never use `md:`/`lg:` classes. Only three layout pieces know the screen width: `AppShell` (bottom tab bar on a phone, side rail on a computer), `SplitView` (list and detail side by side on a computer) and `Sheet` (bottom sheet on a phone, centered dialog on a computer). A screen built for the phone is then right on the computer for free.

- [x] **0. Prepare.** `frontend-v2/` (React, TanStack Router and Query, Tailwind), the shell, offline banner, update prompt, receipt printing carried over.
- [x] **Sign in with phone number and a 4-digit PIN** (decided 14 Dec 2026), like M-Pesa and Duka Flow. Usernames and passwords are gone. The owner gives a temporary PIN; the person chooses their own on first sign-in. Easy PINs (1234, 0000, ...) are refused. Five wrong PINs lock that phone number for 15 minutes from any device; the owner's *Reset PIN* lifts it. The device remembers the last person, so they go straight to the PIN pad.
- [x] **Week 1: Home, Sell, Day book.** Payments, expenses, cash count, voids, receipts.
- [x] **Week 2: Stock, Customers.** Products, fabric with rolls, receive, count corrections; debts, account payments, returns, goods on approval.
- [x] **Week 3: Workroom, Reports, Settings.** Sewing into stock, custom orders; reports; staff (add, reset PIN), suppliers, audit log.
- [ ] **Week 4: try it for real, then switch.** Mum and staff use it on their phones and the counter computer; fix what they trip on; delete the old `frontend/`.

### Where we left off (14 Dec 2026)

Weeks 1 to 3 are built and committed on `feat/mobile-rebuild`. Every screen in `frontend-v2/` is real; nothing is "coming soon".

Next, week 4:

1. Give Aziza and Hassan PINs: More → Staff and roles → Reset PIN.
2. Set `SUPERADMIN_PHONE` and `SUPERADMIN_PIN` on the live server.
3. Deploy `frontend-v2`, install it from Edge on the counter computer, and print a test receipt.
4. Mum and staff use it for a few days; fix what they trip on.
5. Switch over and delete the old `frontend/`.

Not yet tried in a browser: cancelling an order, voiding an order payment, adding or editing staff, editing a role, the suppliers screen.
Small annoyance: on a computer the Sewing tab shows an empty right-hand panel, because batches have no detail screen.

To run it locally: `php artisan serve --port=8010` in `backend/`, `npx vite` in `frontend-v2/` (http://localhost:5181). The local test owner's phone and PIN are `DEV_OWNER_PHONE` and `DEV_OWNER_PIN` in `backend/.env`.

## 6. API checks along the way

The backend stays, but a phone on mobile data needs fewer and smaller requests:

- [ ] **Home summary:** one endpoint returning today's totals and the "needs attention" lines instead of several calls.
- [ ] **Server-side search and pagination** on every list the new screens use (products, fabrics, rolls, customers, orders).
- [ ] **Customers** detail returns balance and goods out on approval together, since they now share a screen.

## 7. Desktop application

Decided 14 December 2026: the shop uses **Windows** computers (one or two at the counter, shared by several staff), wants **printed receipts** from a small receipt printer, and has **no cash drawer**.

### The desktop app is the installed PWA

The same web app, installed from **Microsoft Edge** (already on every Windows PC) or Chrome. It opens in its own window and appears in the Start menu and taskbar, and it updates itself through the existing update prompt. No native wrapper is needed:

| Need | How it is met |
|---|---|
| Own window and icon | PWA install from Edge |
| Updates | Existing service worker + `UpdatePrompt`; nothing to reinstall on any PC or phone |
| Receipts without a print dialog | Thermal printer as the Windows default printer + `--kiosk-printing` on the app shortcut |
| Two computers selling at once | Already safe: the API locks stock rows, so the same item cannot be sold twice |
| Several staff on one computer | Personal logins; sign out on handover; idle logout already exists |

A native wrapper (**Electron**, because it has silent printing built in) is only needed if the shop later adds a cash drawer or `--kiosk-printing` proves unreliable. Tauri's printing support is weaker. A Windows installer would also need a code-signing certificate, or Windows shows a "protected your PC" warning.

### Receipt printer

- **Buy:** an **80 mm USB thermal receipt printer with a Windows driver** (ESC/POS compatible; Epson TM-T20 class or a common Xprinter 80 mm model). 80 mm fits item, quantity and price on one line. Avoid Bluetooth-only and 58 mm models.
- **Set up:** install the driver, set it as the **Windows default printer**, set paper to 80 mm (roll) in the driver.
- **Shortcut:** add `--kiosk-printing` to the installed app's shortcut (right-click → Properties → Target). Edge must be fully closed when the app starts, or the flag is ignored; if receipts start showing the print dialog, that is the cause.
- **Phones** do not print. Sales made on a phone can be reprinted from the Day book on the counter computer.

### Receipt content (to build)

Shop name and phone · sale number (`sales.number`) · date and time · each line: item, colour, quantity, agreed price · total · each payment: method, amount, M-Pesa code · balance on account if any · served by · a short footer (returns policy, Paybill 492438). Printed from the sale confirmation and from any sale in the Day book.

### Shared computers

- One Windows user account for the shop; each staff member signs into **Trendy** with their own phone number and PIN.
- Handing over takes seconds: sign out, tap *Not you?*, type your number and PIN. Edge never offers to save a PIN typed on the keypad, so nobody can sign in as someone else by accident and "served by" and the audit log stay true.

## 8. Onboarding (after the rebuild, about 4 weeks)

**Before**
- [ ] Confirm database backups run and a restore has been tried once.
- [ ] Set `SUPERADMIN_PHONE` and `SUPERADMIN_PIN` on the server (the old username and password settings are gone).
- [ ] Add every staff member with their phone number and a temporary PIN.

**Devices**
- [ ] Buy the printer; install its driver on the counter computer(s).
- [ ] Install the app from Edge on each computer and phone; add `--kiosk-printing` to the computer shortcuts.
- [ ] Have a phone hotspot ready as backup internet; sales need a connection.

**People**
- [ ] Each person signs in once and chooses their own PIN.
- [ ] Train staff on Sell, Day book, receipts and signing out.
- [ ] Run alongside the paper sales book for a few days; compare Day book totals with the book every evening.
- [ ] Stop the paper book once the totals agree.

Either way the desktop app is a client of the hosted API, and the offline rule in section 1 still applies.
