package com.ordersync.exception;

/** Maps to HTTP 409. Thrown when the same order is submitted to the warehouse twice. */
public class DuplicateResourceException extends RuntimeException {
    public DuplicateResourceException(String message) {
        super(message);
    }
}
