# TableTurn Kitchen Management

TableTurn is a multi-tenant kitchen order management and dispatch platform.

## Requirements

- Node.js 22+
- Docker with Docker Compose

## Local API development

```bash
cd api
cp .env.example .env
npm install
npx prisma generate
npm run dev
```

Update `DATABASE_URL` in `api/.env` as needed. The API runs at `http://localhost:4000`.

## Docker

Start PostgreSQL, Redis, and the API:

```bash
docker compose up --build
```

Stop the stack:

```bash
docker compose down
```

## Health check

- API root: `http://localhost:4000/`
- Health: `http://localhost:4000/health`

A successful database health check returns HTTP 200.

## Render staging

`render.yaml` defines a Render staging web service and PostgreSQL database.

In the Render dashboard, create a new Blueprint and select this repository. Render will provision `tableturn-postgres` and `tableturn-api-staging`, then expose the staging URL through the service dashboard.
