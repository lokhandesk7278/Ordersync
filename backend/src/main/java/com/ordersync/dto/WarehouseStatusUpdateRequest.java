package com.ordersync.dto;

import com.ordersync.entity.WarehouseStatus;
import jakarta.validation.constraints.NotNull;

public record WarehouseStatusUpdateRequest(
        @NotNull(message = "Status is required (RECEIVED, PROCESSING, PACKED, SHIPPED or DELIVERED)")
        WarehouseStatus status) {
}
