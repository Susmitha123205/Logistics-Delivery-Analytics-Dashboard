-- MySQL-ready schema for AI-Powered Logistics & Delivery Analytics Dashboard

CREATE TABLE IF NOT EXISTS upload_batches (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    total_rows INT NOT NULL,
    valid_rows INT NOT NULL,
    duplicate_rows INT NOT NULL DEFAULT 0,
    missing_cells INT NOT NULL DEFAULT 0,
    invalid_type_cells INT NOT NULL DEFAULT 0,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS shipments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    batch_id BIGINT NULL,
    order_id VARCHAR(100) NULL,
    order_date DATE NULL,
    delivery_date DATE NULL,
    expected_delivery_date DATE NULL,
    actual_delivery_date DATE NULL,
    customer_city VARCHAR(120) NULL,
    warehouse VARCHAR(120) NULL,
    delivery_partner VARCHAR(120) NULL,
    shipping_cost DECIMAL(12, 2) NULL,
    delivery_status VARCHAR(60) NULL,
    distance_km DECIMAL(10, 2) NULL,
    payment_mode VARCHAR(60) NULL,
    INDEX idx_order_id (order_id),
    INDEX idx_customer_city (customer_city),
    INDEX idx_delivery_partner (delivery_partner),
    INDEX idx_delivery_status (delivery_status),
    INDEX idx_order_date (order_date),
    CONSTRAINT fk_shipments_batch
      FOREIGN KEY (batch_id) REFERENCES upload_batches(id)
      ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
