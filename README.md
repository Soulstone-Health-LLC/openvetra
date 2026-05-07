# openvetra

Open-source veterinary practice management system.

## Getting Started

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose
- Copy `.env.example` to `.env` and fill in the required values

### Development

Start all services (frontend, backend, MongoDB):

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001

### Production

```bash
make prod-up
```

Uses `docker-compose.prod.yaml` with HTTPS via Caddy.

## Documentation

- [Backend](backend/README.md) — API, testing, and scripts
