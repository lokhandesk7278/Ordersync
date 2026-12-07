package com.ordersync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ordersync.dto.IntegrationLogResponse;
import com.ordersync.dto.WarehouseOrderRequest;
import com.ordersync.dto.WarehouseOrderResponse;
import com.ordersync.entity.IntegrationLog;
import com.ordersync.entity.IntegrationStatus;
import com.ordersync.entity.Order;
import com.ordersync.exception.ResourceNotFoundException;
import com.ordersync.repository.IntegrationLogRepository;
import com.ordersync.repository.OrderRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.LocalDateTime;
import java.util.List;

/**
 * The heart of the project: sends an order to the warehouse over HTTP and records the outcome.
 *
 * NOTE: sendToWarehouse is intentionally NOT @Transactional. The order is already saved before
 * this runs, so a failed HTTP call can never roll the order back.
 */
@Service
public class IntegrationService {

    public static final String SOURCE = "ECOMMERCE";
    public static final String DESTINATION = "WAREHOUSE";
    private static final String WAREHOUSE_ENDPOINT = "/api/warehouse/orders";
    private static final int MAX_ERROR_LENGTH = 900;

    private static final Logger log = LoggerFactory.getLogger(IntegrationService.class);

    private final RestClient warehouseRestClient;
    private final ObjectMapper objectMapper;
    private final OrderRepository orderRepository;
    private final IntegrationLogRepository logRepository;

    public IntegrationService(RestClient warehouseRestClient, ObjectMapper objectMapper,
                              OrderRepository orderRepository, IntegrationLogRepository logRepository) {
        this.warehouseRestClient = warehouseRestClient;
        this.objectMapper = objectMapper;
        this.orderRepository = orderRepository;
        this.logRepository = logRepository;
    }

    /** Sends the order to the warehouse, writes an IntegrationLog row, and updates the order. */
    public Order sendToWarehouse(Order order) {
        LocalDateTime requestTime = LocalDateTime.now();
        IntegrationStatus logStatus;
        IntegrationStatus orderStatus;
        String error = null;

        try {
            WarehouseOrderResponse reply = warehouseRestClient.post()
                    .uri(WAREHOUSE_ENDPOINT)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(WarehouseOrderRequest.from(order))
                    .retrieve()
                    .body(WarehouseOrderResponse.class);

            logStatus = IntegrationStatus.SUCCESS;
            orderStatus = IntegrationStatus.SUCCESS;
            log.info("Order {} sent to warehouse as {}", order.getId(), reply == null ? "?" : reply.warehouseOrderId());

        } catch (HttpClientErrorException.Conflict e) {
            // 409: the warehouse already has this order. The duplicate was rejected (good), and the
            // warehouse does hold the order, so the e-commerce order counts as synced.
            logStatus = IntegrationStatus.FAILED;
            orderStatus = IntegrationStatus.SUCCESS;
            error = "Duplicate prevented: " + extractMessage(e);
            log.warn("Order {}: {}", order.getId(), error);

        } catch (RestClientResponseException e) {
            // The warehouse answered, but with an error status (400 validation, 500 crash, ...).
            logStatus = IntegrationStatus.FAILED;
            orderStatus = IntegrationStatus.FAILED;
            error = "Warehouse responded with HTTP " + e.getStatusCode().value() + ": " + extractMessage(e);
            log.error("Order {}: {}", order.getId(), error);

        } catch (ResourceAccessException e) {
            // Could not connect or timed out: the warehouse is down or unreachable.
            logStatus = IntegrationStatus.FAILED;
            orderStatus = IntegrationStatus.FAILED;
            error = "Warehouse is unreachable: " + rootMessage(e);
            log.error("Order {}: {}", order.getId(), error);

        } catch (RuntimeException e) {
            logStatus = IntegrationStatus.FAILED;
            orderStatus = IntegrationStatus.FAILED;
            error = "Unexpected integration error: " + rootMessage(e);
            log.error("Order {}: {}", order.getId(), error, e);
        }

        saveLog(order.getId(), requestTime, logStatus, error);

        order.setIntegrationStatus(orderStatus);
        order.setIntegrationError(orderStatus == IntegrationStatus.FAILED ? error : null);
        return orderRepository.save(order);
    }

    @Transactional(readOnly = true)
    public List<IntegrationLogResponse> getAllLogs() {
        return logRepository.findAllByOrderByRequestTimestampDescIdDesc().stream()
                .map(IntegrationLogResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public IntegrationLogResponse getLog(Long id) {
        return logRepository.findById(id)
                .map(IntegrationLogResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Integration log not found with id " + id));
    }

    private void saveLog(Long orderId, LocalDateTime requestTime, IntegrationStatus status, String error) {
        IntegrationLog entry = new IntegrationLog();
        entry.setSourceApplication(SOURCE);
        entry.setDestinationApplication(DESTINATION);
        entry.setOrderId(orderId);
        entry.setRequestTimestamp(requestTime);
        entry.setStatus(status);
        entry.setErrorMessage(error);
        logRepository.save(entry);
    }

    /** Pulls the "message" field out of the warehouse's JSON error body, if there is one. */
    private String extractMessage(RestClientResponseException e) {
        String body = e.getResponseBodyAsString();
        try {
            JsonNode json = objectMapper.readTree(body);
            if (json.hasNonNull("message")) {
                String message = json.get("message").asText();
                if (json.hasNonNull("fieldErrors")) {
                    message += " " + json.get("fieldErrors");
                }
                return truncate(message);
            }
        } catch (Exception ignored) {
            // body was not JSON; fall through
        }
        if (body == null || body.isBlank()) {
            HttpStatusCode code = e.getStatusCode();
            return "HTTP " + code.value() + " " + e.getStatusText();
        }
        return truncate(body);
    }

    private String rootMessage(Throwable t) {
        Throwable root = t;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String text = root.getClass().getSimpleName() + (root.getMessage() == null ? "" : ": " + root.getMessage());
        return truncate(text);
    }

    private String truncate(String text) {
        return text.length() <= MAX_ERROR_LENGTH ? text : text.substring(0, MAX_ERROR_LENGTH) + "...";
    }
}
