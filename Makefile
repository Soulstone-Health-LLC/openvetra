# Makefile
.PHONY: build run up stop clean logs start api restart seed seed-demo demo \
        prod-up prod-start prod-stop prod-logs prod-seed \
        restart-demo restart-seed wait-backend

# Docker-related variables
DOCKER_COMPOSE = docker compose
PROD_COMPOSE = docker compose -f docker-compose.prod.yaml

# Build the Docker image
build:
	$(DOCKER_COMPOSE) build

# Run the Docker container
run:
	$(DOCKER_COMPOSE) up

# Build and run the Docker container
up:
	$(DOCKER_COMPOSE) up --build -d

# Stop and remove the Docker container
stop:
	$(DOCKER_COMPOSE) down

# Clean up Docker images and volumes
clean:
	$(DOCKER_COMPOSE) down -v

# View the logs
logs:
	$(DOCKER_COMPOSE) logs --tail=100 -f

# Start containers without rebuilding
start:
	$(DOCKER_COMPOSE) up -d

# Build and run only MongoDB and backend (for API testing without frontend)
api:
	$(DOCKER_COMPOSE) up --build -d mongodb backend

# Run the full performance seed script inside the running backend container
seed:
	$(DOCKER_COMPOSE) exec backend npm run seed

# Run the demo (small) seed script
seed-demo:
	$(DOCKER_COMPOSE) exec backend npm run seed:demo

# Bring up MongoDB + backend, then seed demo data
demo: api
	$(DOCKER_COMPOSE) exec backend npm run seed

# Wait for the backend Node.js process to be accepting connections
wait-backend:
	@printf 'Waiting for backend to be ready'
	@until docker compose exec -T backend \
	  node --input-type=module -e \
	  "import http from 'http'; \
	   const req = http.get('http://localhost:3001/api/v1/practice-settings/public', \
	     r => process.exit(r.statusCode < 500 ? 0 : 1)); \
	   req.on('error', () => process.exit(1));" \
	  2>/dev/null; do \
	  printf '.'; sleep 2; \
	done
	@echo ' ready'

# Quick restart
restart: stop build up

# Restart with seed data
restart-demo: stop clean build up wait-backend seed-demo

# Restart with demo data
restart-seed: stop clean build up wait-backend seed

# ── Production (Caddy + TLS) ──────────────────────────────────────────────────

# Build and start all production containers (including Caddy)
prod-up:
	$(PROD_COMPOSE) up --build -d

# Start production containers without rebuilding
prod-start:
	$(PROD_COMPOSE) up -d

# Stop production containers
prod-stop:
	$(PROD_COMPOSE) down

# View production logs
prod-logs:
	$(PROD_COMPOSE) logs --tail=100 -f

# Run the seed script in the production backend container
prod-seed:
	$(PROD_COMPOSE) exec backend npm run seed