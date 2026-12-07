package com.ordersync.dto;

import com.ordersync.entity.WarehouseOrder;
import com.ordersync.entity.WarehouseStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record WarehouseOrderResponse(
        Long id,
        String warehouseOrderId,
        Long externalOrderId,
        String customerName,
        String customerEmail,
        String productName,
        Integer quantity,
        BigDecimal unitPrice,
        BigDecimal totalAmount,
        WarehouseStatus status,
        WarehouseStatus nextStatus,
        boolean cancelled,
        LocalDateTime receivedAt,
        LocalDateTime updatedAt) {

    public static WarehouseOrderResponse from(WarehouseOrder w) {
        return new WarehouseOrderResponse(w.getId(), w.getWarehouseOrderId(), w.getExternalOrderId(),
                w.getCustomerName(), w.getCustomerEmail(), w.getProductName(), w.getQuantity(),
                w.getUnitPrice(), w.getTotalAmount(), w.getStatus(), w.getStatus().next(), w.isCancelled(),
                w.getReceivedAt(), w.getUpdatedAt());
    }
}
