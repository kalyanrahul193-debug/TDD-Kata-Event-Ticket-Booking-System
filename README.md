# StagePass — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** following a strict **Red–Green–Refactor** workflow. It features a RESTful Node.js/TypeScript/Express API backed by a persistent file-based SQLite database (`node:sqlite`), JWT authentication with role-based access control, atomic ticket booking & cancellation transactions, and a responsive React + Tailwind CSS single-page application.

---

## Key Features & Business Rules

### Backend API & Domain Rules
- **Persistent Database**: Uses an on-disk SQLite database (`WAL` mode, foreign keys enforced via `PRAGMA foreign_keys = ON`). In-memory databases (`:memory:`) are explicitly rejected.
- **JWT Authentication & Roles**:
  - User registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) with `bcryptjs` password hashing.
  - Self-registration defaults to `user` role and blocks unauthorized `admin` escalation.
  - All `/api/events` and `/api/bookings` endpoints require a valid `Authorization: Bearer <token>` JWT.
  - Event creation, editing, deletion, and seat additions are restricted to `admin` users (`403 Forbidden` otherwise).
- **Event Management & Search**:
  - Each event has a unique `id`, unique `eventCode` (enforced case-insensitively on both create and update), `name`, `venue`, `category`, `dateTime` (normalized to UTC ISO-8601), `ticketPrice`, and `seatsAvailable`.
  - `GET /api/events` returns upcoming events sorted chronologically (`?includePast=true` available for admin/audit views).
  - `GET /api/events/search` filters by `name`, `venue`, `category`, date range (`startDate`/`endDate`), and price range (`minPrice`/`maxPrice`).
- **Transactional Ticket Booking & Cancellation**:
  - `POST /api/events/:id/book` executes inside a `BEGIN IMMEDIATE` SQLite transaction to prevent concurrent overselling.
  - Rejects non-integer, zero, negative, or over-capacity ticket counts without altering `seatsAvailable`.
  - Rejects booking past or already started events (`dateTime <= now`).
  - Persists booking snapshots (`userId`, `eventId`, `tickets`, `unitPrice`, `totalPrice` locked at booking time, `bookedAt`, and `status`).
  - `POST /api/bookings/:id/cancel` allows **only the booking owner** to cancel **once**, **before the event starts**, returning tickets atomically to `seatsAvailable`.
  - `POST /api/events/:id/add-seats` allows admins to add whole-number seat quantities.

### Frontend Application (React + Tailwind CSS)
- **Authentication Views**: Sign In and Create Account forms with password visibility toggle, inline API error feedback, and one-click Quick Demo credentials.
- **Events Dashboard**: Displays upcoming events (with an optional toggle to inspect past/started events), live seat availability, multi-criteria search & filter bar, and a `"Book Tickets"` button disabled automatically when an event is **Sold Out** or **Already Started**.
- **Interactive Booking Modal**: Stepper/numeric ticket selector with live total price calculation and instant dashboard seat updates.
- **My Bookings Page**: Lists all bookings for the signed-in user with historical pricing, booking timestamps, status badges (`confirmed` / `cancelled`), and a `"Cancel Booking"` button shown only on eligible upcoming confirmed bookings.
- **Admin Event Console**: Role-guarded `/admin` view to create events, edit existing events, add seats, and delete events.

---

## Architecture

The backend follows **SOLID** principles with clear separation of concerns:

```text
backend/
├── src/
│   ├── config/        # Environment configuration
│   ├── db/            # Persistent SQLite setup, schema, and idempotent seeding
│   ├── middleware/    # JWT verification, admin guard, centralized error handler
│   ├── repositories/  # SqliteUserRepository, SqliteEventRepository, SqliteBookingRepository
│   ├── services/      # AuthService, EventService, BookingService (business logic)
│   ├── controllers/   # HTTP request/response adapters
│   ├── routes/        # Express routers (/api/auth, /api/events, /api/bookings)
│   ├── utils/         # Typed AppError hierarchy and input validators
│   ├── app.ts         # Express app factory (injectable AppDatabase)
│   └── server.ts      # Production/dev entry point
└── tests/
    ├── unit/          # Isolated service, validator, seed, and DB guard unit tests
    └── integration/   # Supertest suites against real temporary on-disk SQLite DBs

frontend/
├── src/
│   ├── api/           # Typed fetch API client
│   ├── components/    # Navbar, EventCard, ModalShell, BookingModal, EventFormModal, AddSeatsModal
│   ├── context/       # AuthContext (JWT & user persistence)
│   ├── pages/         # LoginPage, RegisterPage, DashboardPage, MyBookingsPage, AdminDashboardPage
│   └── utils/         # Currency/date formatters and status helpers
└── tests/             # Vitest + React Testing Library flow & component tests
```

---

## Local Setup & Running Instructions

### Prerequisites
- **Node.js `>= 22.13.0`** (uses Node's built-in `node:sqlite` `DatabaseSync` module; verified on Node `v25.8.2`)
- **npm `>= 10`**

### 1. Install Dependencies
From the repository root:

```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Defaults work out of the box (`PORT=4000`, `DATABASE_PATH=./data/event-booking.db`, `CORS_ORIGIN=http://localhost:5173`). To customize backend settings, copy `backend/.env.example` to `backend/.env`:

```bash
cp backend/.env.example backend/.env
```

### 3. Seed Sample Data (Optional)
Starting the backend automatically seeds sample accounts and events idempotently, or you can run the CLI seed manually:

```bash
npm --prefix backend run seed
```

#### Seeded Accounts
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@stagepass.dev` | `Admin@123` |
| **Customer** | `alex@stagepass.dev` | `User@123` |

### 4. Run Both Backend and Frontend
From the repository root:

```bash
npm run dev
```

- **Frontend SPA**: `http://localhost:5173`
- **Backend REST API**: `http://localhost:4000` (Health check: `GET http://localhost:4000/api/health`)

Or start them separately:

```bash
npm run dev:backend
npm run dev:frontend
```

### 5. Build & Test Commands

```bash
# Run all backend and frontend tests
npm test

# Run tests with V8 coverage reports
npm run test:coverage

# Typecheck and build both packages
npm run build
```

---

## REST API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `POST` | `/api/events` | Admin | Create a new event (unique `eventCode`) |
| `GET` | `/api/events` | Authenticated | List upcoming events (`?includePast=true` optional) |
| `GET` | `/api/events/search` | Authenticated | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `PUT` | `/api/events/:id` | Admin | Update event details (validates unique `eventCode`) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/book` | Authenticated | Book `{ "tickets": N }` tickets atomically |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": N }` available seats |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking before event start |

---

## Application Screenshots

### 1. Sign In & Quick Demo Access
![Sign In Page](docs/screenshots/01-login-page.png)

### 2. Upcoming Events Dashboard & Search Filters
Includes disabled state guards for **Sold Out** and **Already Started** events:
![Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. Interactive Ticket Booking Modal
![Booking Modal](docs/screenshots/03-booking-modal.png)

### 4. My Bookings & Cancellation Controls
![My Bookings Page](docs/screenshots/04-my-bookings.png)

### 5. Admin Event Console (Create, Edit, Add Seats, Delete)
![Admin Event Console](docs/screenshots/05-admin-console.png)

---

## Test Report

Both backend and frontend suites were built with strict TDD (`Red → Green → Refactor`) and verified after final refactoring:

### Backend Test Suite (`npm --prefix backend run test:coverage`)
- **Test Files**: `8 passed (8)`
  - `tests/unit/database.test.ts` (1 test)
  - `tests/unit/authService.test.ts` (5 tests)
  - `tests/unit/eventService.test.ts` (4 tests)
  - `tests/unit/bookingService.test.ts` (3 tests)
  - `tests/unit/seed.test.ts` (1 test)
  - `tests/integration/auth.test.ts` (7 tests)
  - `tests/integration/events.test.ts` (6 tests)
  - `tests/integration/bookings.test.ts` (7 tests)
- **Total Tests**: **34 passed (34)**
- **Coverage (V8)**:
  - Statements: **93.21%**
  - Branches: **85.34%**
  - Functions: **98.92%**
  - Lines: **93.21%**

### Frontend Test Suite (`npm --prefix frontend run test:coverage`)
- **Test Files**: `3 passed (3)`
  - `tests/auth.test.tsx` (2 tests)
  - `tests/dashboard.test.tsx` (3 tests)
  - `tests/bookingsAndAdmin.test.tsx` (3 tests)
- **Total Tests**: **8 passed (8)**
- **Coverage (V8)**:
  - Statements: **92.88%**
  - Branches: **77.25%**
  - Functions: **80.41%**
  - Lines: **92.88%**

### Production Builds
- `npm --prefix backend run build` (`tsc`) — passed with 0 errors.
- `npm --prefix frontend run build` (`tsc -b && vite build`) — passed with 0 errors.

---

## My AI Usage

### AI Tools Used
- **Antigravity IDE (powered by Gemini)**: Used as an agentic pair-programming partner throughout the entire development lifecycle, with every AI-assisted commit tagged using `Co-authored-by: Gemini (Antigravity) <gemini@users.noreply.github.com>`. Unedited session logs are stored in `prompts/`.

### How I Used AI
1. **Architecture & Specification Breakdown**: Mapped the kata's business rules (unique `eventCode`, historical price snapshot on bookings, owner-only pre-start cancellation, atomic concurrency protection, and strict non-in-memory SQLite persistence) into a layered TypeScript backend (`repositories`, `services`, `controllers`, `middleware`).
2. **TDD Red–Green–Refactor Authoring**: Wrote failing Vitest + Supertest integration tests and React Testing Library tests first (`test:` commits), verified them failing before writing implementation (`feat:` commits), and extracted shared abstractions (`validators.ts`, `assertEventHasNotStarted`, `ModalShell.tsx`) during `refactor:` commits.
3. **Debugging & Edge-Case Resolution**:
   - Diagnosed a subtle UX bug caught by React Testing Library in `BookingModal`: resetting numeric input state on empty string prevented clearing `'1'` before typing `'2'`, fixed by managing raw string state alongside derived integer validation.
   - Added a `localStorage` test setup shim in `frontend/tests/setup.ts` to handle Node 25's unconfigured experimental `globalThis.localStorage` stub inside `jsdom`.
   - Resolved Express v5 `req.params.id` (`string | string[]`) typing cleanly via `extractRouteParam`.
4. **Live End-to-End Browser Verification**: Used an AI browser subagent to walk through login, dashboard filtering, booking creation, My Bookings cancellation, and Admin Event Console verification against the running SQLite-backed server and capture screenshots.

### Reflection on AI Impact
Using AI in a disciplined TDD loop amplified speed without sacrificing correctness. Writing the failing test specs upfront ensured the AI's generated code stayed tightly constrained to exact API contracts and edge cases (such as `BEGIN IMMEDIATE` transaction locking against concurrent ticket overbooking and preserving historical `totalPrice` if an admin later updates ticket prices). Reviewing every test output, TypeScript build, and browser flow independently kept engineering control and code quality high.
