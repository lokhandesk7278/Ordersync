package com.ordersync.controller;

import com.ordersync.dto.WarehouseOrderRequest;
import com.ordersync.dto.WarehouseOrderResponse;
import com.ordersync.dto.WarehouseStatusUpdateRequest;
import com.ordersync.service.WarehouseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/warehouse/orders")
@Tag(name = "2. Warehouse Orders")
public class WarehouseController {

    private final WarehouseService warehouseService;

    public WarehouseController(WarehouseService warehouseService) {
        this.warehouseService = warehouseService;
    }

    @PostMapping
    @Operation(summary = "Receive an order from the e-commerce system (this is the integration endpoint)")
    public ResponseEntity<WarehouseOrderResponse> receive(@Valid @RequestBody WarehouseOrderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(warehouseService.receiveOrder(request));
    }

    @GetMapping
    @Operation(summary = "List all warehouse orders (newest first)")
    public List<WarehouseOrderResponse> getAll() {
        return warehouseService.getAll();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get one warehouse order by its warehouse database ID")
    public WarehouseOrderResponse getById(@PathVariable Long id) {
        return warehouseService.getById(id);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Move a warehouse order to its next status")
    public WarehouseOrderResponse updateStatus(@PathVariable Long id,
                                               @Valid @RequestBody WarehouseStatusUpdateRequest request) {
        return warehouseService.updateStatus(id, request);
    }

    @GetMapping("/track/{orderId}")
    @Operation(summary = "Track a warehouse order by the ORIGINAL e-commerce order ID")
    public WarehouseOrderResponse track(@PathVariable Long orderId) {
        return warehouseService.track(orderId);
    }
}
