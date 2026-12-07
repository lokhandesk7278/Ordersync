package com.ordersync.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** Body of POST /api/orders and PUT /api/orders/{id}. The total is calculated by the server. */
public record OrderRequest(

        @NotBlank(message = "Customer name is required")
        @Size(max = 100, message = "Customer name must be at most 100 characters")
        String customerName,

        @NotBlank(message = "Customer email is required")
        @Email(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "Customer email must be a valid email address")
        @Size(max = 150, message = "Customer email must be at most 150 characters")
        String customerEmail,

        @NotBlank(message = "Product name is required")
        @Size(max = 150, message = "Product name must be at most 150 characters")
        String productName,

        @NotNull(message = "Quantity is required")
        @Positive(message = "Quantity must be greater than zero")
        @Max(value = 10000, message = "Quantity must be at most 10000")
        Integer quantity,

        @NotNull(message = "Unit price is required")
        @DecimalMin(value = "0.00", message = "Unit price must not be negative")
        @Digits(integer = 8, fraction = 2, message = "Unit price allows up to 8 digits and 2 decimals")
        BigDecimal unitPrice) {
}
