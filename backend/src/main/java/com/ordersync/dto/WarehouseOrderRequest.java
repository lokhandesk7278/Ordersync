package com.ordersync.dto;

import com.ordersync.entity.Order;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/**
 * The JSON message the e-commerce module sends to the warehouse module.
 * The warehouse validates it again, because it must never trust another system's data.
 */
public record WarehouseOrderRequest(

        @NotNull(message = "externalOrderId is required")
        @Positive(message = "externalOrderId must be greater than zero")
        Long externalOrderId,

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
        Integer quantity,

        @NotNull(message = "Unit price is required")
        @DecimalMin(value = "0.00", message = "Unit price must not be negative")
        @Digits(integer = 8, fraction = 2, message = "Unit price allows up to 8 digits and 2 decimals")
        BigDecimal unitPrice,

        @NotNull(message = "Total amount is required")
        @DecimalMin(value = "0.00", message = "Total amount must not be negative")
        @Digits(integer = 12, fraction = 2, message = "Total amount allows up to 12 digits and 2 decimals")
        BigDecimal totalAmount) {

    /** Builds the outgoing message from an e-commerce order. */
    public static WarehouseOrderRequest from(Order o) {
        return new WarehouseOrderRequest(o.getId(), o.getCustomerName(), o.getCustomerEmail(),
                o.getProductName(), o.getQuantity(), o.getUnitPrice(), o.getTotalAmount());
    }
}
