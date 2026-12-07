package com.ordersync.repository;

import com.ordersync.entity.WarehouseOrder;
import com.ordersync.entity.WarehouseStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WarehouseOrderRepository extends JpaRepository<WarehouseOrder, Long> {

    List<WarehouseOrder> findAllByOrderByIdDesc();

    Optional<WarehouseOrder> findByExternalOrderId(Long externalOrderId);

    boolean existsByExternalOrderId(Long externalOrderId);

    long countByStatus(WarehouseStatus status);
}
