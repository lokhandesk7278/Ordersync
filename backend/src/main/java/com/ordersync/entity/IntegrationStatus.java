package com.ordersync.entity;

/** PENDING is only used on an order that has not been sent yet. Logs are SUCCESS or FAILED. */
public enum IntegrationStatus {
    PENDING,
    SUCCESS,
    FAILED
}
