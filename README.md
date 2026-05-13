# OpenVetra

![OpenVetra](frontend/public/logo-horizontal.svg)

Open-source veterinary practice management system — built for clinics, by the community.

[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL_3.0-7467d7.svg)](LICENSE)
![Node ≥24](https://img.shields.io/badge/Node-%E2%89%A524-brightgreen.svg)
![MongoDB 8](https://img.shields.io/badge/MongoDB-8-47A248.svg?logo=mongodb&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED.svg?logo=docker&logoColor=white)

---

## About

OpenVetra is a free, self-hosted electronic health record (EHR) and practice management platform designed specifically for veterinary clinics. It covers the full patient encounter lifecycle — from appointment scheduling and clinical documentation to billing, payments, and client communications — in a single, unified system. Built on a modern open-source stack and licensed under AGPL-3.0, OpenVetra is community-driven and designed to remain free for practices of any size.

---

## Screenshots

### Login

![Login Screen](docs/screenshots/login.png)

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Patient Record

![Patient Record](docs/screenshots/patient.png)

### Appointment Scheduling

![Appointment Scheduling](docs/screenshots/appointments.png)

### Visits & Clinical Documentation

![Visits & Clinical Documentation](docs/screenshots/visit.png)

### Ledger & Billing

![Ledger & Billing](docs/screenshots/ledger.png)

![Charges](docs/screenshots/charges.png)

![Payments](docs/screenshots/payments.png)

### Clients

![Clients](docs/screenshots/client.png)

![Statements](docs/screenshots/statement.png)

### Settings & Administration

![User Management](docs/screenshots/users.png)

![Location Settings](docs/screenshots/locations.png)

![Code Catalog](docs/screenshots/codecatalog.png)

### Reports & Analytics

![Reports](docs/screenshots/reports.png)

![Audit Log](docs/screenshots/auditlog.png)

### Client Portal

![Pet Information](docs/screenshots/petownerportal-patient.png)

![Billing Information](docs/screenshots/petownerportal-billing.png)

---

## Features

| Area                         | Highlights                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| **Patient & Client Records** | Species, breed, microchip, full medical history; linked owner profiles and contact details    |
| **Appointment Scheduling**   | Calendar-based scheduling with status tracking and multi-location support                     |
| **Clinical Documentation**   | SOAP notes, vitals, visit summaries, diagnoses, and vaccination records                       |
| **Diagnoses**                | Diagnosis coding (SNOMED, CPT, and custom catalogs)                                           |
| **Lab Orders & Results**     | Lab order management with result tracking                                                     |
| **Vaccinations**             | Vaccination records, due date tracking, and reminders                                         |
| **Prescriptions**            | Medication records, dosing details, and renewal tracking                                      |
| **Billing & Charges**        | Service charge posting, configurable service items, and procedure code catalogs               |
| **Payments & Invoices**      | Payment recording, allocation to charges, and PDF invoice generation                          |
| **Client Portal**            | Pet owner authentication portal for self-service access to records                            |
| **Practice Administration**  | Multi-location support, user roles & permissions (RBAC), practice branding, and audit logging |
| **Reporting & Dashboard**    | Practice-wide analytics and financial reporting                                               |

---

## Tech Stack

| Frontend                       | Backend                             |
| ------------------------------ | ----------------------------------- |
| React 19                       | Node.js ≥24                         |
| Vite 8                         | Express 5                           |
| Bootstrap 5.3                  | MongoDB 8 + Mongoose 9              |
| React Router 7                 | Passport.js (JWT, httpOnly cookies) |
| Recharts                       | PDFKit (invoice generation)         |
| @dnd-kit                       | Multer + Sharp (file uploads)       |
| Vitest + React Testing Library | Jest + mongodb-memory-server        |

---

## Architecture Overview

OpenVetra is a self-hosted, single-practice deployment composed of three services orchestrated by Docker Compose:

- **Frontend** — A React 19 single-page application served by a Vite dev server (development) or a static build behind Caddy (production). Communicates exclusively with the backend REST API.
- **Backend** — An Express 5 REST API that handles all business logic, authentication, and database operations. Authentication uses JWT tokens stored in httpOnly cookies, preventing client-side token access.
- **MongoDB** — A MongoDB 8 database with persistent volume storage. In production it is not exposed outside the Docker network.

In **production**, a [Caddy](https://caddyserver.com/) reverse proxy sits in front of both services, automatically provisioning and renewing TLS certificates via Let's Encrypt. No manual certificate management is required.

**Access control** is enforced via role-based access control (RBAC) with five roles: _Admin_, _Veterinarian_, _Technician_, _Office Staff_, and _Pet Owner_ (portal). All sensitive actions are recorded in an immutable audit log.

```text
Browser
  └─► Caddy (TLS termination, :443)
        ├─► Frontend (React SPA)
        └─► Backend API (Express)
              └─► MongoDB
```

---

## Getting Started

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose

### Environment Setup

```bash
cp .env.sample .env
```

Open `.env` and fill in the required values. At minimum you must set:

| Variable         | Description                            |
| ---------------- | -------------------------------------- |
| `MONGO_USERNAME` | MongoDB auth username                  |
| `MONGO_PASSWORD` | MongoDB auth password                  |
| `JWT_SECRET`     | Cryptographically secure random string |
| `ADMIN_EMAIL`    | Initial admin account email            |
| `ADMIN_PASSWORD` | Initial admin account password         |

Generate a secure `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

For **production**, also set:

| Variable          | Description                                      |
| ----------------- | ------------------------------------------------ |
| `DOMAIN`          | Your domain name (e.g. `clinic.example.com`)     |
| `CADDY_TLS_EMAIL` | Email for Let's Encrypt certificate registration |

### Development

Build and start all services (frontend, backend, MongoDB) with hot reload:

```bash
make up
# or
docker compose up --build
```

| Service     | URL                     |
| ----------- | ----------------------- |
| Frontend    | `http://localhost:3000` |
| Backend API | `http://localhost:3001` |

Seed the database with sample data:

```bash
make seed        # full dataset
make seed-demo   # smaller demo dataset
```

Or start with demo data in one step:

```bash
make demo
```

### Production

```bash
make prod-up
```

Uses `docker-compose.prod.yaml`. Caddy automatically provisions HTTPS using the `DOMAIN` and `CADDY_TLS_EMAIL` values from `.env`.

---

## Testing

**Backend** (runs inside the Docker container using an in-memory MongoDB instance):

```bash
docker compose exec backend npm test

# Run a specific test file
docker compose exec backend npm test tests/patients.test.js
```

**Frontend:**

```bash
cd frontend
npm test                  # watch mode
npm run test:coverage     # with coverage report
```

---

## Make Commands

| Command             | Description                                    |
| ------------------- | ---------------------------------------------- |
| `make up`           | Build and start all dev services               |
| `make start`        | Start containers without rebuilding            |
| `make stop`         | Stop and remove containers                     |
| `make clean`        | Stop, remove containers, and delete volumes    |
| `make logs`         | Tail service logs                              |
| `make seed`         | Seed database with full dataset                |
| `make seed-demo`    | Seed database with demo dataset                |
| `make demo`         | Start API and seed demo data                   |
| `make restart`      | Full stop → clean → rebuild → start            |
| `make restart-demo` | Full restart with demo data                    |
| `make api`          | Start only MongoDB + backend (for API testing) |
| `make prod-up`      | Start production stack with Caddy TLS          |
| `make prod-stop`    | Stop production containers                     |
| `make prod-logs`    | Tail production logs                           |

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines on reporting bugs, requesting features, setting up a development environment, and submitting pull requests. By participating, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

For security vulnerabilities, please follow the responsible disclosure process described in [SECURITY.md](SECURITY.md) rather than opening a public issue.

Additional documentation:

- [Backend API & Scripts](backend/README.md)
- [Product Requirements](docs/PRD.md)

---

## License

OpenVetra is licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE). This means any modified version deployed over a network must also be made available under the same license. See the [LICENSE](LICENSE) file for full terms.
