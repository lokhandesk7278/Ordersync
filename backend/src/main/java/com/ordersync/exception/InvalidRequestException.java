package com.ordersync.exception;

/** Maps to HTTP 400. The data is well-formed JSON but breaks a business rule. */
public class InvalidRequestException extends RuntimeException {
    public InvalidRequestException(String message) {
        super(message);
    }
}
