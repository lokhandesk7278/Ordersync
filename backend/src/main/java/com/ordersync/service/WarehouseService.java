package com.ordersync.service;

import com.ordersync.dto.WarehouseOrderRequest;
import com.ordersync.dto.WarehouseOrderResponse;
import com.ordersync.dto.WarehouseStatusUpdateRequest;
import com.ordersync.entity.WarehouseOrder;
import com.ordersync.entity.WarehouseStatus;
import com.ordersync.exception.DuplicateResourceException;
import com.ordersync.exception.InvalidOperationException;
import com.ordersync.exception.InvalidRequestException;
import com.ordersync.exception.ResourceNotFoundException;
import com.ordersync.repository.WarehouseOrderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

/** Warehouse module business logic. It knows nothing about how the e-commerce module works. */
@Service
public class WarehouseService {

    private final WarehouseOrderRepository repository;

    public WarehouseService(WarehouseOrderRepository repository) {
        this.repository = repository;
    }

    /** Called (over HTTP) by the e-commerce module. */
    @Transactional
    public WarehouseOrderResponse receiveOrder(WarehouseOrderRequest request) {
        // 1. Duplicate check. The UNIQUE column in the database is the second line of defence.
        if (repository.existsByExternalOrderId(request.externalOrderId())) {
            throw new DuplicateResourceException(
                    "A warehouse order already exists for e-commerce order ID " + request.externalOrderId() + ".");
        }

        // 2. Business validation: the total must equal quantity x unit price.
        BigDecimal expected = request.unitPrice().multiply(BigDecimal.valueOf(request.quantity()))
                .setScale(2, RoundingMode.HALF_UP);
        if (request.totalAmount().compareTo(expected) != 0) {
            throw new InvalidRequestException("totalAmount " + request.totalAmount()
                    + " does not match quantity x unitPrice (" + expected + ").");
        }

        // 3. Store it and give it a warehouse order ID.
        LocalDateTime now = LocalDateTime.now();
        WarehouseOrder w = new WarehouseOrder();
        w.setWarehouseOrderId(generateWarehouseOrderId());
        w.setExternalOrderId(request.externalOrderId());
        w.setCustomerName(request.customerName().trim());
        w.setCustomerEmail(request.customerEmail().trim());
        w.setProductName(request.productName().trim());
        w.setQuantity(request.quantity());
        w.setUnitPrice(request.unitPrice().setScale(2, RoundingMode.HALF_UP));
        w.setTotalAmount(expected);
        w.setStatus(WarehouseStatus.RECEIVED);
        w.setCancelled(false);
        w.setReceivedAt(now);
        w.setUpdatedAt(now);
        return WarehouseOrderResponse.from(repository.save(w));
    }

    @Transactional(readOnly = true)
    public List<WarehouseOrderResponse> getAll() {
        return repository.findAllByOrderByIdDesc().stream().map(WarehouseOrderResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public WarehouseOrderResponse getById(Long id) {
        return WarehouseOrderResponse.from(find(id));
    }

    /** Look up by the ORIGINAL e-commerce order ID. */
    @Transactional(readOnly = true)
    public WarehouseOrderResponse track(Long externalOrderId) {
        return repository.findByExternalOrderId(externalOrderId)
                .map(WarehouseOrderResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No warehouse order found for e-commerce order ID " + externalOrderId));
    }

    /** Statuses must move forward one step at a time: RECEIVED > PROCESSING > PACKED > SHIPPED > DELIVERED. */
    @Transactional
    public WarehouseOrderResponse updateStatus(Long id, WarehouseStatusUpdateRequest request) {
        WarehouseOrder w = find(id);
        if (w.isCancelled()) {
            throw new InvalidOperationException("The e-commerce order was cancelled, so this warehouse order can no longer change.");
        }
        WarehouseStatus current = w.getStatus();
        WarehouseStatus requested = request.status();
        WarehouseStatus allowed = current.next();

        if (requested != allowed) {
            String hint = allowed == null
                    ? "The order is already " + current + "."
                    : "The next allowed status is " + allowed + ".";
            throw new InvalidOperationException("Invalid status change " + current + " -> " + requested + ". " + hint);
        }
        w.setStatus(requested);
        w.setUpdatedAt(LocalDateTime.now());
        return WarehouseOrderResponse.from(repository.save(w));
    }

    private WarehouseOrder find(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Warehouse order not found with id " + id));
    }

    /** Example: WH-20261120-A1B2C3 */
    private String generateWarehouseOrderId() {
        String date = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        String random = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase();
        return "WH-" + date + "-" + random;
    }
}
