# openvetra — Backend

Express API for the OpenVetra veterinary practice management system.

- **Runtime:** Node.js 24
- **Framework:** Express 5
- **Database:** MongoDB 8 (via Mongoose)
- **Auth:** JWT (passport-jwt, cookie + Bearer header)

## Running Tests

Tests use Jest with an in-memory MongoDB instance (`mongodb-memory-server`) and must run **inside the Docker container**.

**Run the full test suite:**

```bash
docker compose exec backend sh -c 'NODE_OPTIONS=--experimental-vm-modules node_modules/.bin/jest --no-coverage --forceExit'
```

**Run a single test file:**

```bash
docker compose exec backend sh -c 'NODE_OPTIONS=--experimental-vm-modules node_modules/.bin/jest --no-coverage --forceExit tests/patients.test.js'
```

**Watch mode (inside the container):**

```bash
docker compose exec backend sh -c 'NODE_OPTIONS=--experimental-vm-modules node_modules/.bin/jest --watchAll'
```

> **Note:** Running `npm test` directly from the host will fail because the `mongodb-memory-server` binary is only downloaded inside the container.

## Scripts

| Command             | Description                      |
| ------------------- | -------------------------------- |
| `npm start`         | Start the API server             |
| `npm run dev`       | Start with nodemon (auto-reload) |
| `npm run seed`      | Seed the database with base data |
| `npm run seed:demo` | Seed the database with demo data |
