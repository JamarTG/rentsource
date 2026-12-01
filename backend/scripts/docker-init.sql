-- Runs once when the Docker MySQL volume is first created: adds the test database.
CREATE DATABASE IF NOT EXISTS `rentsource_test` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT ALL PRIVILEGES ON `rentsource_test`.* TO 'rentsource'@'%';
