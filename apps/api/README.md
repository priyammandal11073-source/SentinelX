# SentinelX Backend API

Node.js / Express REST API and telemetry ingestion gateway for SentinelX.

## Architecture

- **Runtime**: Node.js 20+ (Node.js 26 compatible)
- **Framework**: Express with TypeScript
- **Database ODM**: Mongoose with MongoDB 7.0 Community
- **Validation**: Zod environment and request payload validation
- **Middleware**: Request logger with UUID correlation, standard error response envelope, CORS

## Available Endpoints

- `GET /api/v1/health`: Returns API status, uptime, timestamp, and MongoDB connection health state.

## Local Development

```bash
cd apps/api
npm install
npm run dev
```

Build and typecheck:
```bash
npm run build
npm run typecheck
```
