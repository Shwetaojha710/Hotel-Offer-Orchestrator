# Hotel Offer Orchestrator

This project fetches hotel offers from two mock suppliers, compares them, and returns the cheapest offer for each hotel.

For a city request, the API starts a Temporal workflow. The workflow calls both suppliers at the same time, keeps the lowest price when the same hotel appears twice, and includes hotels that only one supplier sells. The API then saves that list in Redis and returns it.

A later request can filter that saved list by price. Filtering reads Redis only. It does not call the suppliers again.

## Technologies

- Node.js
- TypeScript
- Express.js
- Temporal.io
- Redis
- Docker and Docker Compose

## Project structure

```text
hotel-offer-orchestrator/
├── src/
│   ├── activities/
│   │   └── hotel.activities.ts    # Fetch Supplier A and Supplier B
│   ├── workflows/
│   │   └── hotel.workflow.ts      # Compare offers and keep the lowest price
│   ├── routes/
│   │   ├── hotel.routes.ts        # Main hotel API
│   │   └── supplier.routes.ts     # Mock supplier APIs
│   ├── services/
│   │   └── redis.service.ts       # Save hotels and filter by price
│   ├── data/
│   │   └── suppliers.data.ts      # Hardcoded supplier hotels
│   ├── workers/
│   │   └── hotel.worker.ts        # Temporal worker
│   ├── config/
│   │   ├── env.ts                 # Environment variables
│   │   └── temporal.ts            # Temporal client
│   ├── types/
│   │   └── hotel.ts               # Hotel types
│   ├── app.ts                     # Express app and health check
│   └── server.ts                  # Start Redis, Temporal, worker, and HTTP
├── postman/
│   └── hotel-api.postman_collection.json
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

## How Temporal works in this project

Temporal runs the comparison outside the HTTP request handler.

1. `GET /api/hotels?city=delhi` starts the `hotelOfferWorkflow` workflow.
2. The workflow is placed on the task queue `hotel-task-queue`.
3. The worker picks up the workflow.
4. The workflow calls the Supplier A and Supplier B activities with `Promise.all`, so both requests run at the same time.
5. Each activity sends an HTTP request to the mock supplier API.
6. The workflow compares hotels by name. The cheaper offer is kept. A hotel sold by only one supplier is kept as well.
7. The workflow returns the final list to Express.

Express then saves the list in Redis and sends the JSON response. The workflow does not talk to Redis or Express.

If the same hotel has the same price at both suppliers, Supplier A is kept.

You can watch workflow runs in the Temporal Web UI at [http://localhost:8233](http://localhost:8233).

## How Redis is used

After a city is fetched, Redis stores two keys:

| Key | Type | Purpose |
| --- | --- | --- |
| `hotels:delhi` | String | The full hotel list as JSON |
| `hotels:delhi:prices` | Sorted set | Hotel name scored by price |

The city name in the key comes from the request. `mumbai` uses `hotels:mumbai` and `hotels:mumbai:prices`.

A new request for the same city replaces both keys, so old hotels are removed.

`GET /api/hotels?city=delhi&minPrice=3000&maxPrice=6000` does not start a workflow. It uses `ZRANGEBYSCORE` on the sorted set and returns hotels whose prices are inside that range, including the minimum and maximum. If the city has never been fetched, the API asks you to call it once without price filters.

Supported cities with hotel data are `delhi` and `mumbai`. Any other city, such as `pune`, returns an empty list and still saves that empty list. Use a city you have not requested yet, such as `jaipur`, to see the missing-cache response.

## Install dependencies

You need:

- Node.js 20 or newer
- npm
- Docker Desktop, with Docker Compose

Install the Node packages from the project folder:

```bash
npm install
```

## Environment variables

Copy the example file:

```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS or Linux
cp .env.example .env
```

`.env.example`:

```text
PORT=3000
REDIS_URL=redis://localhost:6379
TEMPORAL_ADDRESS=localhost:7233
SUPPLIER_BASE_URL=http://localhost:3000
```

Use these values when the API runs on your machine and Redis and Temporal run in Docker.

`docker compose up --build` does not use this file for the app container. Compose sets the same variables to Docker service names: `redis`, `temporal`, and `app`.

## Run locally

Start Redis and Temporal, then run the API on your machine.

```bash
docker compose up redis temporal
```

In a second terminal:

```bash
npm install
npm run build
npm start
```

The API listens on [http://localhost:3000](http://localhost:3000).

For development without building first, you can use:

```bash
npm run dev
```

`npm start` already starts the Temporal worker. To run the worker by itself in another process:

```bash
npm run worker
```

## Run with Docker Compose

From the project folder:

```bash
docker compose up --build
```

This starts:

- the Node.js app on port `3000`
- Redis on port `6379`
- the Temporal development server on port `7233`
- the Temporal Web UI on port `8233`

The Temporal image is the official development server. It is a real Temporal server with SQLite and the Web UI, meant for local use.

Stop it with Ctrl+C, or from another terminal:

```bash
docker compose down
```

## API endpoints

### Get hotels

`GET /api/hotels?city=delhi`

Calls both suppliers through Temporal, saves the result, and returns the cheapest offer per hotel.

```bash
curl "http://localhost:3000/api/hotels?city=delhi"
```

```json
[
  {
    "name": "Holtin",
    "price": 5340,
    "supplier": "Supplier B",
    "commissionPct": 20
  },
  {
    "name": "ITC Maurya",
    "price": 9800,
    "supplier": "Supplier B",
    "commissionPct": 18
  },
  {
    "name": "Leela Palace",
    "price": 14500,
    "supplier": "Supplier B",
    "commissionPct": 14
  },
  {
    "name": "Radison",
    "price": 5900,
    "supplier": "Supplier A",
    "commissionPct": 13
  },
  {
    "name": "Taj Hotel",
    "price": 7000,
    "supplier": "Supplier B",
    "commissionPct": 15
  },
  {
    "name": "The Oberoi",
    "price": 12000,
    "supplier": "Supplier A",
    "commissionPct": 8
  }
]
```

Holtin is sold by both suppliers. Supplier B is cheaper, so that offer is returned. The Oberoi is only sold by Supplier A, so it stays in the list.

`GET /api/hotels?city=mumbai` works the same way. `GET /api/hotels?city=pune` returns `[]`.

### Filter by price

`GET /api/hotels?city=delhi&minPrice=3000&maxPrice=6000`

Reads the saved Delhi list from Redis. Call the city endpoint without prices before using this.

```bash
curl "http://localhost:3000/api/hotels?city=delhi&minPrice=3000&maxPrice=6000"
```

```json
[
  {
    "name": "Holtin",
    "price": 5340,
    "supplier": "Supplier B",
    "commissionPct": 20
  },
  {
    "name": "Radison",
    "price": 5900,
    "supplier": "Supplier A",
    "commissionPct": 13
  }
]
```

If Redis has no list for the city:

```bash
curl "http://localhost:3000/api/hotels?city=jaipur&minPrice=1000&maxPrice=9000"
```

```json
{
  "message": "No hotel data found for jaipur. Please call /api/hotels?city=jaipur without price filters first."
}
```

`city` is required. `minPrice` and `maxPrice` must be sent together, must be numbers greater than or equal to 0, and `minPrice` cannot be greater than `maxPrice`. Invalid query parameters return status `400`.

### Supplier A

`GET /supplierA/hotels?city=delhi`

Returns that supplier's hardcoded hotels, including `hotelId` and `city`.

### Supplier B

`GET /supplierB/hotels?city=delhi`

Same shape as Supplier A, with different prices for the shared hotels.

### Health check

`GET /health`

```json
{
  "server": "healthy",
  "redis": "healthy",
  "temporal": "healthy",
  "supplierA": "healthy",
  "supplierB": "healthy"
}
```

Each field is `healthy` or `unavailable`.

On PowerShell, `curl` may be an alias. Use `curl.exe` with the same URL if that happens.

## Import the Postman collection

1. Open Postman.
2. Click **Import**.
3. Choose `postman/hotel-api.postman_collection.json`.
4. The collection variable `baseUrl` is `http://localhost:3000`. Change it if the API is running somewhere else.

Run **Get hotels for Delhi** before **Filter hotels by price**. The filter request expects Delhi to already be stored in Redis.

The collection includes:

1. Get hotels for Delhi.
2. Get hotels for Mumbai.
3. Get hotels for a city with no results.
4. Filter hotels by minimum and maximum price.
5. Filter hotels when Redis has no saved data.
6. Check application health.
7. Check Supplier A.
8. Check Supplier B.
