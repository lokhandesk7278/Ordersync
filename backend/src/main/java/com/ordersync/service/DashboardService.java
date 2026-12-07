package com.ordersync.service;

import com.ordersync.dto.DashboardStatsResponse;
import com.ordersync.entity.IntegrationStatus;
import com.ordersync.entity.OrderStatus;
import com.ordersync.entity.WarehouseStatus;
import com.ordersync.repository.IntegrationLogRepository;
import com.ordersync.repository.OrderRepository;
import com.ordersync.repository.WarehouseOrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

/** Counts for the dashboard page. All numbers come straight from the database. */
@Service
public class DashboardService {

    private final OrderRepository orderRepository;
    private final WarehouseOrderRepository warehouseOrderRepository;
    private final IntegrationLogRepository logRepository;

    public DashboardService(OrderRepository orderRepository,
                            WarehouseOrderRepository warehouseOrderRepository,
                            IntegrationLogRepository logRepository) {
        this.orderRepository = orderRepository;
        this.warehouseOrderRepository = warehouseOrderRepository;
        this.logRepository = logRepository;
    }

    @Transactional(readOnly = true)
    public DashboardStatsResponse getStats() {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (WarehouseStatus status : WarehouseStatus.values()) {
            byStatus.put(status.name(), warehouseOrderRepository.countByStatus(status));
        }
        return new DashboardStatsResponse(
                orderRepository.count(),
                orderRepository.countByStatus(OrderStatus.CANCELLED),
                warehouseOrderRepository.count(),
                byStatus,
                logRepository.countByStatus(IntegrationStatus.SUCCESS),
                logRepository.countByStatus(IntegrationStatus.FAILED));
    }
}
