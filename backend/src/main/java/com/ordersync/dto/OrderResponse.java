package com.ordersync.dto;

import com.ordersync.entity.IntegrationStatus;
import com.ordersync.entity.Order;
import com.ordersync.entity.OrderStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record OrderResponse(
        Long id,
        String customerName,
        String customerEmail,
        String productName,
        Integer quantity,
        BigDecimal unitPrice,
        BigDecimal totalAmount,
        LocalDateTime orderDate,
        OrderStatus status,
        IntegrationStatus integrationStatus,
        String integrationError) {

    public static OrderResponse from(Order o) {
        return new OrderResponse(o.getId(), o.getCustomerName(), o.getCustomerEmail(), o.getProductName(),
                o.getQuantity(), o.getUnitPrice(), o.getTotalAmount(), o.getOrderDate(), o.getStatus(),
                o.getIntegrationStatus(), o.getIntegrationError());
    }
}
