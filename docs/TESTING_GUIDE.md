# OrderSync testing guide (Postman and Swagger)

Base URL: `http://localhost:8080`. Swagger UI: `http://localhost:8080/swagger-ui.html`.

## 0. Import the collection

1. Postman → **Import** → choose `postman/OrderSync.postman_collection.json`.
2. The collection variable `baseUrl` is already `http://localhost:8080`.
3. Folders **1 to 5** can be run in order with the **Collection Runner**. Each request has test scripts that
   check the status code and save IDs (`orderId`, `warehouseId`, ...) for the next request.
4. Folder **6** (failed integration) is manual because it needs a backend restart.

Start from an empty database for the cleanest run:
`psql -U postgres -c "DROP DATABASE ordersync;" -c "CREATE DATABASE ordersync;"` and restart the backend.

## 1. Successful integration workflow

**Create the order** `POST /api/orders` → **201 Created**

```json
{
  "customerName": "Aarav Sharma",
  "customerEmail": "aarav.sharma@example.com",
  "productName": "Wireless Keyboard",
  "quantity": 2,
  "unitPrice": 49.99
}
```

Response (the `integrationStatus` field proves the warehouse call worked):

```json
{
  "id": 1,
  "customerName": "Aarav Sharma",
  "customerEmail": "aarav.sharma@example.com",
  "productName": "Wireless Keyboard",
  "quantity": 2,
  "unitPrice": 49.99,
  "totalAmount": 99.98,
  "orderDate": "2026-11-20T10:15:30.123456",
  "status": "PLACED",
  "integrationStatus": "SUCCESS",
  "integrationError": null
}
```

**Confirm it arrived** `GET /api/warehouse/orders/track/1` → **200 OK**

```json
{
  "id": 1,
  "warehouseOrderId": "WH-20261120-A1B2C3",
  "externalOrderId": 1,
  "customerName": "Aarav Sharma",
  "customerEmail": "aarav.sharma@example.com",
  "productName": "Wireless Keyboard",
  "quantity": 2,
  "unitPrice": 49.99,
  "totalAmount": 99.98,
  "status": "RECEIVED",
  "nextStatus": "PROCESSING",
  "cancelled": false,
  "receivedAt": "2026-11-20T10:15:30.456789",
  "updatedAt": "2026-11-20T10:15:30.456789"
}
```

**Check the log** `GET /api/integration/logs` → **200 OK**

```json
[
  {
    "id": 1,
    "sourceApplication": "ECOMMERCE",
    "destinationApplication": "WAREHOUSE",
    "orderId": 1,
    "requestTimestamp": "2026-11-20T10:15:30.400000",
    "status": "SUCCESS",
    "errorMessage": null
  }
]
```

## 2. Every endpoint at a glance

| Step | Request | Body | Expected |
|---|---|---|---|
| Create order | `POST /api/orders` | order JSON | 201 |
| List orders | `GET /api/orders` | none | 200 |
| Get order | `GET /api/orders/1` | none | 200, or 404 if the ID does not exist |
| Update order | `PUT /api/orders/1` | order JSON | 200 (409 once the warehouse is past RECEIVED) |
| Cancel order | `PATCH /api/orders/1/cancel` | none | 200 (409 if already cancelled or past RECEIVED) |
| Retry sync | `POST /api/orders/1/sync` | none | 200 (409 if already synced or cancelled) |
| Receive order (integration endpoint) | `POST /api/warehouse/orders` | warehouse JSON | 201, 400, or 409 duplicate |
| List warehouse orders | `GET /api/warehouse/orders` | none | 200 |
| Get warehouse order | `GET /api/warehouse/orders/1` | none | 200 / 404 |
| Update status | `PATCH /api/warehouse/orders/1/status` | `{"status":"PROCESSING"}` | 200 / 400 / 409 |
| Track | `GET /api/warehouse/orders/track/1` | none | 200 / 404 |
| Integration logs | `GET /api/integration/logs` | none | 200 |
| One log | `GET /api/integration/logs/1` | none | 200 / 404 |
| Dashboard | `GET /api/dashboard/stats` | none | 200 |

## 3. Warehouse status update testing

Statuses move forward one step at a time: RECEIVED → PROCESSING → PACKED → SHIPPED → DELIVERED.

`PATCH /api/warehouse/orders/1/status` with `{"status": "PROCESSING"}` → **200**, `status` becomes `PROCESSING`.

Skipping a step, `{"status": "SHIPPED"}` → **409 Conflict**:

```json
{
  "timestamp": "2026-11-20T10:20:00.123456",
  "status": 409,
  "error": "Conflict",
  "message": "Invalid status change PROCESSING -> SHIPPED. The next allowed status is PACKED.",
  "path": "/api/warehouse/orders/1/status"
}
```

An unknown value such as `{"status": "FLYING"}` → **400 Bad Request**.

## 4. Invalid input testing

`POST /api/orders` with `{"customerName": "", "customerEmail": "nope", "productName": "Pen", "quantity": 0, "unitPrice": -1}` → **400**:

```json
{
  "timestamp": "2026-11-20T10:25:00.123456",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed. Check fieldErrors for details.",
  "path": "/api/orders",
  "fieldErrors": {
    "customerName": "Customer name is required",
    "customerEmail": "Customer email must be a valid email address",
    "quantity": "Quantity must be greater than zero",
    "unitPrice": "Unit price must not be negative"
  }
}
```

(The order of keys inside `fieldErrors` can vary.) Also try malformed JSON (400), `GET /api/orders/999999` (404) and `GET /api/orders/abc` (400).

## 5. Duplicate order testing

Send the warehouse the same e-commerce order twice, `POST /api/warehouse/orders`:

```json
{
  "externalOrderId": 1,
  "customerName": "Aarav Sharma",
  "customerEmail": "aarav.sharma@example.com",
  "productName": "Wireless Keyboard",
  "quantity": 2,
  "unitPrice": 49.99,
  "totalAmount": 99.98
}
```

If order 1 is already in the warehouse → **409 Conflict**:

```json
{
  "timestamp": "2026-11-20T10:30:00.123456",
  "status": 409,
  "error": "Conflict",
  "message": "A warehouse order already exists for e-commerce order ID 1.",
  "path": "/api/warehouse/orders"
}
```

Duplicates are blocked twice: by a lookup in `WarehouseService`, and by the `UNIQUE` constraint on
`warehouse_orders.external_order_id` as a safety net.

## 6. Failed integration workflow

1. Stop the backend. Start it with the demo profile, which points the warehouse URL at a closed port:

   ```bash
   cd backend
   mvn spring-boot:run -Dspring-boot.run.profiles=failed-demo
   ```

2. `POST /api/orders` with any valid order → still **201**, because the order itself is saved, but:

   ```json
   {
     "id": 2,
     "...": "...",
     "status": "PLACED",
     "integrationStatus": "FAILED",
     "integrationError": "Warehouse is unreachable: ConnectException: Connection refused"
   }
   ```

   The exact wording of the error depends on your operating system.

3. `GET /api/integration/logs` shows a `FAILED` entry with the same error message.
4. Stop the backend and start it normally (`mvn spring-boot:run`).
5. `POST /api/orders/2/sync` → **200**, `integrationStatus` is now `SUCCESS`, and a new `SUCCESS` log is written.

## 7. Using Swagger UI

1. Open `http://localhost:8080/swagger-ui.html`.
2. Expand an endpoint, click **Try it out**, edit the example JSON, click **Execute**.
3. The response code and body appear below the button.

## 8. Frontend checks

With both apps running, open `http://localhost:5173` and try: create an order (watch the sync badge),
open it and cancel, advance a warehouse order step by step, track by order ID, and filter the logs by FAILED.
