package com.ordersync.repository;

import com.ordersync.entity.Order;
import com.ordersync.entity.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findAllByOrderByIdDesc();

    long countByStatus(OrderStatus status);
}
