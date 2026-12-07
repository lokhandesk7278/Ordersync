# OrderSync: API-Based Order Integration System

A small, complete example of **application-to-application integration**. An e-commerce module takes customer
orders and sends them, over a real HTTP/JSON call, to a warehouse module that tracks their processing.
Every attempt is logged, duplicates are rejected, and a React dashboard sits on top of the live APIs.

## Problem statement

Companies run separate systems (shop, warehouse, shipping). Orders must move between them reliably, and when
a hand-off fails someone has to see **what failed and why**, then be able to retry it. OrderSync demonstrates
that flow end to end with validation, error handling, duplicate protection and an audit trail.

## Features

- E-commerce orders: create, list, view, update, cancel. The total is calculated by the server.
- Warehouse orders with generated IDs (`WH-20261120-A1B2C3`) and a five-step status workflow.
- Real integration: `RestClient` posts JSON from the e-commerce module to the warehouse API.
- Duplicate protection (service check plus a database `UNIQUE` constraint).
- Integration log for every attempt (`SUCCESS` / `FAILED` with the error message), and a retry endpoint.
- Bean Validation, JSON error responses, correct HTTP status codes, global `@ControllerAdvice` handler.
- Swagger UI, an importable Postman collection, and a React + Vite dashboard.

## Technologies

Java 17, Spring Boot 3.3, Spring Web, Spring Data JPA, Hibernate, PostgreSQL, Maven, Jackson, Bean Validation,
springdoc-openapi (Swagger), React 18 and Vite (plain CSS, no UI libraries), Postman.

## System architecture

```mermaid
flowchart LR
    UI["React dashboard<br/>(Vite, :5173)"] -->|"/api (proxied)"| API

    subgraph API["Spring Boot application (:8080)"]
        direction LR
        EC["E-commerce module<br/>OrderController / OrderService"]
        INT["IntegrationService<br/>RestClient + logging"]
        WH["Warehouse module<br/>WarehouseController / WarehouseService"]
        EC -->|1. save order| INT
        INT -->|"2. POST /api/warehouse/orders (JSON over HTTP)"| WH
    end

    EC --> DB[("PostgreSQL<br/>orders")]
    WH --> DB2[("PostgreSQL<br/>warehouse_orders")]
    INT --> DB3[("PostgreSQL<br/>integration_logs")]
```

The two modules live in one application but only talk through the HTTP API, exactly as two separate systems would.
`warehouse.api.base-url` decides where the e-commerce side sends orders, so the warehouse could move to its own
service without changing the e-commerce code.

### Workflow

1. `POST /api/orders` validates the body and saves the order (`integrationStatus = PENDING`).
2. `IntegrationService` builds a JSON message and calls `POST /api/warehouse/orders` with `RestClient`.
3. The warehouse validates the message again, rejects duplicates (409), checks the total, generates a
   warehouse order ID and stores the order as `RECEIVED`.
4. The e-commerce side writes an `integration_logs` row and sets the order to `SUCCESS` or `FAILED`
   (with the error text). A failure never rolls back the saved order; use `POST /api/orders/{id}/sync` to retry.

## Database design

Hibernate creates the tables from the entities (`ddl-auto=update`). A readable reference is in
[`backend/docs/schema.sql`](backend/docs/schema.sql).

```mermaid
erDiagram
    orders {
        bigint id PK
        varchar customer_name
        varchar customer_email
        varchar product_name
        int quantity
        numeric unit_price
        numeric total_amount
        timestamp order_date
        varchar status
        varchar integration_status
        varchar integration_error
    }
    warehouse_orders {
        bigint id PK
        varchar warehouse_order_id UK
        bigint external_order_id UK
        varchar status
        boolean cancelled
        timestamp received_at
        timestamp updated_at
    }
    integration_logs {
        bigint id PK
        varchar source_application
        varchar destination_application
        bigint order_id
        timestamp request_timestamp
        varchar status
        varchar error_message
    }
    orders ||--o| warehouse_orders : "external_order_id = id (by value)"
    orders ||--o{ integration_logs : "order_id = id (by value)"
```

There are **no database foreign keys** between the tables on purpose. In a real integration the shop and the
warehouse own separate databases, so they link by ID value only. The duplicate rule is a `UNIQUE` constraint
on `warehouse_orders.external_order_id`. Log rows must also survive if an order is ever removed.

## API endpoints

| Area | Method and path | Purpose |
|---|---|---|
| E-commerce | `POST /api/orders` | Create an order and send it to the warehouse |
| | `GET /api/orders` | List orders |
| | `GET /api/orders/{id}` | Get one order |
| | `PUT /api/orders/{id}` | Update (only while the warehouse status is RECEIVED) |
| | `PATCH /api/orders/{id}/cancel` | Cancel (only while the warehouse status is RECEIVED) |
| | `POST /api/orders/{id}/sync` | Retry a failed warehouse hand-off |
| Warehouse | `POST /api/warehouse/orders` | Receive an order (the integration endpoint) |
| | `GET /api/warehouse/orders` | List warehouse orders |
| | `GET /api/warehouse/orders/{id}` | Get one warehouse order |
| | `PATCH /api/warehouse/orders/{id}/status` | Move to the next status |
| | `GET /api/warehouse/orders/track/{orderId}` | Track by e-commerce order ID |
| Integration | `GET /api/integration/logs` | List logs |
| | `GET /api/integration/logs/{id}` | Get one log |
| Dashboard | `GET /api/dashboard/stats` | Counts for the dashboard |

Rules worth knowing: warehouse status moves forward one step at a time. Updating or cancelling an order is
blocked once the warehouse has started processing it. Cancelling an order flags its warehouse copy as cancelled.
Full request/response examples are in [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md).

## Folder structure

```
ordersync/
├── backend/
│   ├── pom.xml
│   ├── docs/schema.sql
│   └── src/main/
│       ├── resources/ application.properties, application-failed-demo.properties
│       └── java/com/ordersync/
│           ├── OrderSyncApplication.java
│           ├── config/       RestClientConfig, OpenApiConfig, WebConfig
│           ├── controller/   OrderController, WarehouseController, IntegrationController, DashboardController
│           ├── service/      OrderService, WarehouseService, IntegrationService, DashboardService
│           ├── repository/   OrderRepository, WarehouseOrderRepository, IntegrationLogRepository
│           ├── entity/       Order, WarehouseOrder, IntegrationLog + status enums
│           ├── dto/          request/response records, ApiError
│           └── exception/    custom exceptions + GlobalExceptionHandler
├── frontend/                 React + Vite
│   └── src/ App.jsx, api.js, styles.css, components/ui.jsx, pages/{Dashboard,Orders,Warehouse,Logs}.jsx
├── postman/OrderSync.postman_collection.json
└── docs/TESTING_GUIDE.md
```

## Installation and running

**Prerequisites:** JDK 17+, Maven 3.9+, PostgreSQL 14+, Node.js 18+.

### 1. Create the database

```bash
psql -U postgres -c "CREATE DATABASE ordersync;"
```

The defaults are user `postgres`, password `postgres`, `localhost:5432`. To change them, edit
`backend/src/main/resources/application.properties` or set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`.

### 2. Start the backend

```bash
cd backend
mvn clean package
mvn spring-boot:run
```

Hibernate creates the three tables on first start. The API is at `http://localhost:8080`.

### 3. Start the frontend (second terminal)

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` to port 8080. For a deployed build, set
`VITE_API_BASE_URL` before `npm run build`.

If you change `server.port`, also change `warehouse.api.base-url` (the application calls itself) and the proxy
target in `frontend/vite.config.js`.

## Swagger UI

Open **http://localhost:8080/swagger-ui.html**, expand an endpoint, press **Try it out**, edit the example,
press **Execute**. Raw OpenAPI JSON: `http://localhost:8080/v3/api-docs`.

## Postman testing

Import `postman/OrderSync.postman_collection.json`. Folders 1 to 5 run in order in the Collection Runner (success flow,
status updates, cancellation, invalid input, duplicates). Folder 6 demonstrates a failed integration and needs
`mvn spring-boot:run -Dspring-boot.run.profiles=failed-demo`. See [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md).

## Screenshots

| Dashboard | Orders | Warehouse | Integration logs |
|---|---|---|---|
| _add screenshot_ | _add screenshot_ | _add screenshot_ | _add screenshot_ |

## How the key code works (interview notes)

- **DTO records**: controllers accept and return small records, never JPA entities, so the database shape can
  change without breaking the API. Validation annotations on the records produce the 400 responses.
- **`OrderService.createOrder`** is deliberately *not* `@Transactional`: the order is committed first, then the
  warehouse call is made. A failed call therefore cannot lose the customer's order.
- **`IntegrationService`** catches three situations separately: warehouse unreachable (`ResourceAccessException`),
  warehouse answered with an error (`RestClientResponseException`), and duplicate (HTTP 409). Each writes a log row.
- **`WarehouseService.receiveOrder`** never trusts the caller: it re-validates, checks the duplicate, and
  recomputes `quantity x unitPrice` before storing.
- **`GlobalExceptionHandler`** maps each exception type to a status code (404, 409, 400, 500) and one JSON shape.
- **Frontend**: `api.js` is the only file that calls `fetch`. Pages load data with the `useLoad` hook and show loading,
  error and empty states. The sidebar dot pings the backend every 20 seconds.

## Future enhancements

Automatic retry with back-off, pagination and server-side search, authentication, outbound webhooks from the
warehouse to e-commerce, Flyway migrations, automated tests (JUnit, MockMvc, Testcontainers), Docker Compose.
