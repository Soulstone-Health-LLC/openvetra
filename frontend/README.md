# OpenVetra — Frontend

React 19 + Vite 8 single-page application for the OpenVetra veterinary practice management system.

## Stack

| Library          | Version | Purpose                              |
| ---------------- | ------- | ------------------------------------ |
| React            | 19      | UI framework                         |
| React Router DOM | 7       | Client-side routing                  |
| Bootstrap        | 5.3     | Component library & layout           |
| Axios            | 1       | HTTP client (wraps `/api/v1`)        |
| React Toastify   | 11      | Toast notifications                  |
| @dnd-kit         | 6/10    | Drag-and-drop (appointment calendar) |
| Recharts         | 3       | Charts (dashboard & reports)         |
| Vitest + RTL     | 4       | Unit & component tests               |

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build → dist/
npm test           # run Vitest in watch mode
npm run test:ci    # single-run tests with coverage
```

The dev server proxies `/api` → `http://backend:3001`. Start the backend first (see root `docker-compose.yaml`).

## Authentication

The backend sets an **httpOnly JWT cookie** on login. The browser sends it automatically with every request — no token management is needed in the frontend. On a 401 response the axios interceptor (`src/api/client.js`) clears localStorage and redirects to `/login`.

User profile data (email, role) is stored in `localStorage` for display purposes only.

## Route structure

| Path        | Access           | Description     |
| ----------- | ---------------- | --------------- |
| `/login`    | Public           | Login page      |
| `/admin/*`  | Staff roles      | Admin interface |
| `/portal/*` | `pet owner` role | Client portal   |

Staff roles: `admin`, `super user`, `veterinarian`, `vet tech`, `receptionist`.

## Project layout

```text
src/
├── api/            # Axios API modules (one per backend resource)
├── components/
│   ├── common/     # LoadingSpinner, ConfirmModal, StatusBadge, ErrorAlert
│   └── layout/     # AdminLayout, PortalLayout, AuthLayout
├── context/        # AuthContext (session state)
├── hooks/          # useAuth
├── pages/
│   ├── auth/       # LoginPage
│   ├── admin/      # All admin pages (grouped by domain)
│   └── portal/     # Pet owner portal pages
├── styles/         # theme.css (Bootstrap CSS custom property overrides)
├── tests/          # setup.js (jest-dom matchers)
└── utils/          # formatters.js (date, currency, species)
```

## Theming

Bootstrap CSS custom properties are overridden in `src/styles/theme.css`. No Sass is required — edit the CSS custom properties directly and rebuild.
