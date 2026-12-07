package com.ordersync.dto;

import com.ordersync.entity.IntegrationLog;
import com.ordersync.entity.IntegrationStatus;

import java.time.LocalDateTime;

public record IntegrationLogResponse(
        Long id,
        String sourceApplication,
        String destinationApplication,
        Long orderId,
        LocalDateTime requestTimestamp,
        IntegrationStatus status,
        String errorMessage) {

    public static IntegrationLogResponse from(IntegrationLog l) {
        return new IntegrationLogResponse(l.getId(), l.getSourceApplication(), l.getDestinationApplication(),
                l.getOrderId(), l.getRequestTimestamp(), l.getStatus(), l.getErrorMessage());
    }
}
