-- Revogue MySQL schema (MySQL 8+).
-- IDs are human-readable strings (U1001, CL-101, REQ-201, DST-301) to match the frontend.

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS distributions;
DROP TABLE IF EXISTS requests;
DROP TABLE IF EXISTS clothing;
DROP TABLE IF EXISTS admins;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  user_id        VARCHAR(16)  NOT NULL PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(190) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  phone          VARCHAR(40)  NOT NULL,
  address        VARCHAR(300) NOT NULL,
  role           ENUM('DONOR', 'RECIPIENT', 'ADMIN') NOT NULL,
  recipient_type ENUM('INDIVIDUAL', 'ORGANIZATION') NULL,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE = InnoDB;

CREATE TABLE admins (
  admin_id   VARCHAR(16) NOT NULL PRIMARY KEY,
  user_id    VARCHAR(16) NOT NULL UNIQUE,
  created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_admins_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE clothing (
  cloth_id             VARCHAR(16)  NOT NULL PRIMARY KEY,
  donor_user_id        VARCHAR(16)  NOT NULL,
  title                VARCHAR(160) NOT NULL,
  category             VARCHAR(60)  NOT NULL,
  size                 VARCHAR(20)  NOT NULL,
  fit                  VARCHAR(20)  NOT NULL DEFAULT 'Unisex',
  `condition`          ENUM('GOOD', 'FAIR', 'DAMAGED') NOT NULL,
  description          VARCHAR(2000) NOT NULL,
  image_url            VARCHAR(500) NOT NULL,
  approval_status      ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  availability_status  ENUM('AVAILABLE', 'UNAVAILABLE', 'RESERVED', 'DISTRIBUTED') NOT NULL DEFAULT 'UNAVAILABLE',
  reviewed_by_admin_id VARCHAR(16)  NULL,
  reviewed_at          DATETIME     NULL,
  review_remarks       VARCHAR(1000) NOT NULL DEFAULT '',
  created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_clothing_condition CHECK (`condition` = 'GOOD'),
  CONSTRAINT fk_clothing_donor FOREIGN KEY (donor_user_id) REFERENCES users (user_id),
  CONSTRAINT fk_clothing_admin FOREIGN KEY (reviewed_by_admin_id) REFERENCES admins (admin_id),
  INDEX idx_clothing_market (approval_status, availability_status, created_at)
) ENGINE = InnoDB;

CREATE TABLE requests (
  request_id              VARCHAR(16)  NOT NULL PRIMARY KEY,
  recipient_user_id       VARCHAR(16)  NOT NULL,
  cloth_id                VARCHAR(16)  NOT NULL,
  request_date            DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status                  ENUM('PENDING', 'APPROVED', 'REJECTED', 'FULFILLED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  message                 VARCHAR(1000) NOT NULL DEFAULT '',
  distribution_preference ENUM('PICKUP', 'DELIVERY') NOT NULL DEFAULT 'PICKUP',
  reviewed_by_admin_id    VARCHAR(16)  NULL,
  reviewed_at             DATETIME     NULL,
  review_remarks          VARCHAR(1000) NOT NULL DEFAULT '',
  CONSTRAINT fk_requests_recipient FOREIGN KEY (recipient_user_id) REFERENCES users (user_id),
  CONSTRAINT fk_requests_cloth FOREIGN KEY (cloth_id) REFERENCES clothing (cloth_id),
  CONSTRAINT fk_requests_admin FOREIGN KEY (reviewed_by_admin_id) REFERENCES admins (admin_id),
  INDEX idx_requests_recipient (recipient_user_id, request_date),
  INDEX idx_requests_cloth (cloth_id, status)
) ENGINE = InnoDB;

CREATE TABLE distributions (
  dist_id             VARCHAR(16)  NOT NULL PRIMARY KEY,
  request_id          VARCHAR(16)  NOT NULL UNIQUE,  -- 1:1 with an approved request
  handled_by_admin_id VARCHAR(16)  NOT NULL,
  distribution_date   DATE         NOT NULL,
  quantity            INT          NOT NULL DEFAULT 1,
  delivery_mode       ENUM('PICKUP', 'DELIVERY') NOT NULL DEFAULT 'PICKUP',
  status              ENUM('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
  remarks             VARCHAR(1000) NOT NULL DEFAULT '',
  created_at          DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at        DATETIME     NULL,
  CONSTRAINT fk_dist_request FOREIGN KEY (request_id) REFERENCES requests (request_id),
  CONSTRAINT fk_dist_admin FOREIGN KEY (handled_by_admin_id) REFERENCES admins (admin_id)
) ENGINE = InnoDB;
