package com.ordersync.controller;

import com.ordersync.dto.IntegrationLogResponse;
import com.ordersync.service.IntegrationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/integration/logs")
@Tag(name = "3. Integration Logs")
public class IntegrationController {

    private final IntegrationService integrationService;

    public IntegrationController(IntegrationService integrationService) {
        this.integrationService = integrationService;
    }

    @GetMapping
    @Operation(summary = "List integration logs (newest first)")
    public List<IntegrationLogResponse> getAll() {
        return integrationService.getAllLogs();
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get one integration log")
    public IntegrationLogResponse getById(@PathVariable Long id) {
        return integrationService.getLog(id);
    }
}
