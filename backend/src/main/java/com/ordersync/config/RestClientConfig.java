package com.ordersync.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Builds the HTTP client the e-commerce module uses to call the warehouse module.
 * The base URL comes from application.properties (warehouse.api.base-url).
 */
@Configuration
public class RestClientConfig {

    @Bean
    public RestClient warehouseRestClient(@Value("${warehouse.api.base-url}") String baseUrl) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000); // give up connecting after 3 seconds
        factory.setReadTimeout(5000);    // give up waiting for a reply after 5 seconds

        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }
}
