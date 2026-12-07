package com.ordersync.entity;

public enum WarehouseStatus {
    RECEIVED,
    PROCESSING,
    PACKED,
    SHIPPED,
    DELIVERED;

    /** The only status an order may move to next, or null when it is already DELIVERED. */
    public WarehouseStatus next() {
        return ordinal() == values().length - 1 ? null : values()[ordinal() + 1];
    }
}
