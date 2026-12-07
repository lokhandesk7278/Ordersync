package com.ordersync.exception;

/** Maps to HTTP 409. The request is valid, but the current state does not allow it. */
public class InvalidOperationException extends RuntimeException {
    public InvalidOperationException(String message) {
        super(message);
    }
}
