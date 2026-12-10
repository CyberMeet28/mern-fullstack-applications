# MERN Stack Fullstack Applications (15 Practical Tasks)

A unified MERN (MongoDB, Express.js, React, Node.js) application containing 5 foundational fullstack modules and 10 practical tasks built on a shared Express + MongoDB + Socket.IO backend and React Router frontend.

---

## Application Flow

1. Unauthenticated visitors are directed to `/login` or `/register`.
2. After signing in with JWT authentication, users land on the central Homepage (`/`), which serves as the single directory for all 15 tasks.
3. Opening any task displays only that module and its internal routes (if any) along with a **Back to Home** button to return to `/`.

---

## All 15 Practical Tasks

### Existing Tasks (1–5)

| # | Task | Frontend Route(s) | Key Concepts |
|---|------|-------------------|--------------|
| 1 | Todo App | `/dashboard` | REST CRUD, `useState`, `useEffect`, Axios |
| 2 | User Authentication System | `/login`, `/register`, `/auth-system` | `bcryptjs`, JWT, `auth` middleware, protected routes |
| 3 | Blog App | `/blog`, `/blog/:id`, `/blog/create`, `/blog/edit/:id` | Mongoose relations, `populate`, search, pagination, Multer uploads, ownership |
| 4 | Mini E-Commerce | `/shop`, `/shop/:id`, `/cart`, `/checkout`, `/orders`, `/admin/products` | Context API (`CartContext`), admin role guard, atomic stock checkout |
| 5 | Expense Tracker with Dashboard | `/expenses` | MongoDB aggregation pipelines, date/category filters, Recharts |

### New Practical Tasks (6–15 / PDF Tasks 1–10)

| Homepage # | PDF Reference | Task | Frontend Route(s) | Key Concepts |
|------------|---------------|------|-------------------|--------------|
| 6 | PDF Task 1 | Notes App | `/notes` | Custom React hook (`useNotes`), reusable components, pinning & search |
| 7 | PDF Task 2 | Contact Manager | `/contacts` | Mongoose schema validators, inline validation, centralized Express error handler |
| 8 | PDF Task 3 | User Profile | `/profile` | Authenticated profile editing, Multer JPG/PNG upload (<= 2 MB), password change |
| 9 | PDF Task 4 | Student Management | `/students` | Admin-only write access (`403` guard), search, sorting, 10-per-page pagination |
| 10 | PDF Task 5 | Simple Chat App | `/chat` | Real-time Socket.IO messaging, group rooms, online members & typing indicators, MongoDB history |
| 11 | PDF Task 6 | Library Management | `/library` | Mongoose `Book` & `BorrowRecord` references, `populate`, atomic issue/return |
| 12 | PDF Task 7 | Feedback and Rating | `/feedback` | Rating validation (`1–5`), star filter, MongoDB `$group` average aggregation |
| 13 | PDF Task 8 | Event Registration | `/events`, `/events/:id` | Seat-limit concurrency guard, duplicate email prevention, React Router detail view |
| 14 | PDF Task 9 | Quiz App | `/quiz` | Single-question flow, hidden answer keys, server-side score calculation |
| 15 | PDF Task 10 | Job Application Tracker | `/jobs` | Mongoose status `enum` (`Applied`, `Interview`, `Selected`, `Rejected`), status counts |

---

## Prerequisites

- **Node.js** (v18+ or v20+ LTS) and **npm**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/todoDB`) or a MongoDB Atlas cluster URI

---

## Setup Instructions

### 1. Configure Environment Variables

Create `server/.env` based on `server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/todoDB
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Create `client/.env` based on `client/.env.example`:

```env
VITE_API_URL=http://localhost:5000
```

### 2. Install Dependencies

```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 3. Create an Admin Account (Recommended for Admin Tasks)

Tasks such as **Admin Products**, **Student Management** (add/edit/delete), and creating events in **Event Registration** require an account with `role: "admin"`:

```bash
cd server
node createAdmin.js "Admin User" "admin@example.com" "adminpass123"
```

### 4. Seed Sample Data (Recommended for Events & Quiz)

Populate sample events for **Event Registration** and sample questions for **Quiz App**:

```bash
cd server
node seedEvents.js
node seedQuiz.js
```

### 5. Run the Application

Open two terminals:

```bash
# Terminal 1: Start Express + Socket.IO backend (port 5000)
cd server
npm run dev
```

```bash
# Terminal 2: Start Vite React frontend (port 5173)
cd client
npm run dev
```

Visit `http://localhost:5173` in your browser.

---

## Production Build & Lint Check

```bash
cd client
npm run lint
npm run build
```

---

## Notes

- Never commit `.env` files or `node_modules/`.
- Uploaded blog images and user profile avatars are stored under `server/uploads/` and served at `/uploads/<filename>`.
