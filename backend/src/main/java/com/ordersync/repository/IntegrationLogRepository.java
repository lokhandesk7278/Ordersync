package com.ordersync.repository;

import com.ordersync.entity.IntegrationLog;
import com.ordersync.entity.IntegrationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IntegrationLogRepository extends JpaRepository<IntegrationLog, Long> {

    List<IntegrationLog> findAllByOrderByRequestTimestampDescIdDesc();

    long countByStatus(IntegrationStatus status);
}
