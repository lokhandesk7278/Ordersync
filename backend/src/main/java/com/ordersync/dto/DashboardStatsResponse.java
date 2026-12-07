package com.ordersync.dto;

import java.util.Map;

public record DashboardStatsResponse(
        long totalOrders,
        long cancelledOrders,
        long warehouseTotal,
        Map<String, Long> warehouseByStatus,
        long integrationSuccess,
        long integrationFailed) {
}
