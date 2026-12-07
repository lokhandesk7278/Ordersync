-- Reference schema for OrderSync.
-- You do NOT need to run this: Hibernate creates the tables automatically
-- (spring.jpa.hibernate.ddl-auto=update). It is here so you can read the design.
-- Hibernate's real output differs slightly (it also adds CHECK constraints for enum columns).

CREATE TABLE orders (
    id                 BIGSERIAL      PRIMARY KEY,
    customer_name      VARCHAR(100)   NOT NULL,
    customer_email     VARCHAR(150)   NOT NULL,
    product_name       VARCHAR(150)   NOT NULL,
    quantity           INTEGER        NOT NULL,
    unit_price         NUMERIC(14,2)  NOT NULL,
    total_amount       NUMERIC(14,2)  NOT NULL,
    order_date         TIMESTAMP(6)   NOT NULL,
    status             VARCHAR(20)    NOT NULL,   -- PLACED | CANCELLED
    integration_status VARCHAR(20)    NOT NULL,   -- PENDING | SUCCESS | FAILED
    integration_error  VARCHAR(1000)
);

CREATE TABLE warehouse_orders (
    id                 BIGSERIAL      PRIMARY KEY,
    warehouse_order_id VARCHAR(40)    NOT NULL UNIQUE,   -- e.g. WH-20261120-A1B2C3
    external_order_id  BIGINT         NOT NULL UNIQUE,   -- e-commerce orders.id; UNIQUE blocks duplicates
    customer_name      VARCHAR(100)   NOT NULL,
    customer_email     VARCHAR(150)   NOT NULL,
    product_name       VARCHAR(150)   NOT NULL,
    quantity           INTEGER        NOT NULL,
    unit_price         NUMERIC(14,2)  NOT NULL,
    total_amount       NUMERIC(14,2)  NOT NULL,
    status             VARCHAR(20)    NOT NULL,   -- RECEIVED | PROCESSING | PACKED | SHIPPED | DELIVERED
    cancelled          BOOLEAN        NOT NULL,
    received_at        TIMESTAMP(6)   NOT NULL,
    updated_at         TIMESTAMP(6)   NOT NULL
);

CREATE TABLE integration_logs (
    id                       BIGSERIAL    PRIMARY KEY,
    source_application       VARCHAR(50)  NOT NULL,   -- ECOMMERCE
    destination_application  VARCHAR(50)  NOT NULL,   -- WAREHOUSE
    order_id                 BIGINT       NOT NULL,
    request_timestamp        TIMESTAMP(6) NOT NULL,
    status                   VARCHAR(20)  NOT NULL,   -- SUCCESS | FAILED
    error_message            VARCHAR(1000)
);
