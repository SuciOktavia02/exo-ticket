CREATE TABLE customers (id INT PRIMARY KEY, name VARCHAR(80), city VARCHAR(40), balance BIGINT NOT NULL);
CREATE TABLE concerts (id INT PRIMARY KEY, city VARCHAR(40), venue VARCHAR(80), show_date DATE, category VARCHAR(20), price BIGINT);
CREATE TABLE stock (concert_id INT PRIMARY KEY, available INT NOT NULL, revenue BIGINT NOT NULL DEFAULT 0);
CREATE TABLE orders (id VARCHAR(36) PRIMARY KEY, customer_id INT, concert_id INT, qty INT, total BIGINT, status VARCHAR(12), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
