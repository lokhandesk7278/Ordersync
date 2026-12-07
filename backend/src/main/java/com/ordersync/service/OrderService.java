package com.ordersync.service;

import com.ordersync.dto.OrderRequest;
import com.ordersync.dto.OrderResponse;
import com.ordersync.entity.IntegrationStatus;
import com.ordersync.entity.Order;
import com.ordersync.entity.OrderStatus;
import com.ordersync.entity.WarehouseOrder;
import com.ordersync.entity.WarehouseStatus;
import com.ordersync.exception.InvalidOperationException;
import com.ordersync.exception.ResourceNotFoundException;
import com.ordersync.repository.OrderRepository;
import com.ordersync.repository.WarehouseOrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/** E-commerce module business logic. */
@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final WarehouseOrderRepository warehouseOrderRepository;
    private final IntegrationService integrationService;

    public OrderService(OrderRepository orderRepository,
                        WarehouseOrderRepository warehouseOrderRepository,
                        IntegrationService integrationService) {
        this.orderRepository = orderRepository;
        this.warehouseOrderRepository = warehouseOrderRepository;
        this.integrationService = integrationService;
    }

    /**
     * Save the order first (its own transaction), then send it to the warehouse.
     * If the warehouse call fails the order stays saved with integrationStatus = FAILED.
     */
    public OrderResponse createOrder(OrderRequest request) {
        Order order = new Order();
        applyRequest(order, request);
        order.setOrderDate(LocalDateTime.now());
        order.setStatus(OrderStatus.PLACED);
        order.setIntegrationStatus(IntegrationStatus.PENDING);

        Order saved = orderRepository.save(order);
        Order synced = integrationService.sendToWarehouse(saved);
        return OrderResponse.from(synced);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAllByOrderByIdDesc().stream().map(OrderResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrder(Long id) {
        return OrderResponse.from(findOrder(id));
    }

    /** Changes are allowed only until the warehouse starts working on the order. */
    @Transactional
    public OrderResponse updateOrder(Long id, OrderRequest request) {
        Order order = findOrder(id);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new InvalidOperationException("Order " + id + " is cancelled and cannot be updated.");
        }
        Optional<WarehouseOrder> warehouseCopy = warehouseOrderRepository.findByExternalOrderId(id);
        assertWarehouseHasNotStarted(warehouseCopy, id, "changed");

        applyRequest(order, request);

        // Keep the warehouse's copy in step with the change.
        warehouseCopy.ifPresent(w -> {
            w.setCustomerName(order.getCustomerName());
            w.setCustomerEmail(order.getCustomerEmail());
            w.setProductName(order.getProductName());
            w.setQuantity(order.getQuantity());
            w.setUnitPrice(order.getUnitPrice());
            w.setTotalAmount(order.getTotalAmount());
            w.setUpdatedAt(LocalDateTime.now());
        });
        return OrderResponse.from(orderRepository.save(order));
    }

    /** Cancel is allowed only until the warehouse starts working on the order. */
    @Transactional
    public OrderResponse cancelOrder(Long id) {
        Order order = findOrder(id);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new InvalidOperationException("Order " + id + " is already cancelled.");
        }
        Optional<WarehouseOrder> warehouseCopy = warehouseOrderRepository.findByExternalOrderId(id);
        assertWarehouseHasNotStarted(warehouseCopy, id, "cancelled");

        order.setStatus(OrderStatus.CANCELLED);
        warehouseCopy.ifPresent(w -> {
            w.setCancelled(true);
            w.setUpdatedAt(LocalDateTime.now());
        });
        return OrderResponse.from(orderRepository.save(order));
    }

    /** Sends an order again after a FAILED integration. */
    public OrderResponse retrySync(Long id) {
        Order order = findOrder(id);
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new InvalidOperationException("Order " + id + " is cancelled and will not be sent to the warehouse.");
        }
        if (order.getIntegrationStatus() == IntegrationStatus.SUCCESS) {
            throw new InvalidOperationException("Order " + id + " has already been sent to the warehouse.");
        }
        return OrderResponse.from(integrationService.sendToWarehouse(order));
    }

    private Order findOrder(Long id) {
        return orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id " + id));
    }

    private void assertWarehouseHasNotStarted(Optional<WarehouseOrder> copy, Long id, String action) {
        copy.ifPresent(w -> {
            if (w.getStatus() != WarehouseStatus.RECEIVED) {
                throw new InvalidOperationException("Order " + id + " is already " + w.getStatus()
                        + " in the warehouse and can no longer be " + action + ".");
            }
        });
    }

    /** Copies request fields onto the entity and calculates totalAmount = quantity x unitPrice. */
    private void applyRequest(Order order, OrderRequest request) {
        BigDecimal unitPrice = request.unitPrice().setScale(2, RoundingMode.HALF_UP);
        order.setCustomerName(request.customerName().trim());
        order.setCustomerEmail(request.customerEmail().trim());
        order.setProductName(request.productName().trim());
        order.setQuantity(request.quantity());
        order.setUnitPrice(unitPrice);
        order.setTotalAmount(unitPrice.multiply(BigDecimal.valueOf(request.quantity())).setScale(2, RoundingMode.HALF_UP));
    }
}
