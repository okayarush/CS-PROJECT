-- Revogue PostgreSQL schema (Neon / PostgreSQL 15+).
-- IDs are human-readable strings (U1001, CL-101, REQ-201, DST-301) to match the frontend.
-- Status columns use CHECK constraints so invalid states can never be stored.

DROP TABLE IF EXISTS distributions, requests, clothing, admins, users CASCADE;

CREATE TABLE users (
  user_id        VARCHAR(16)  PRIMARY KEY,
  name           VARCHAR(120) NOT NULL,
  email          VARCHAR(190) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  phone          VARCHAR(40)  NOT NULL,
  address        VARCHAR(300) NOT NULL,
  role           VARCHAR(12)  NOT NULL CHECK (role IN ('DONOR', 'RECIPIENT', 'ADMIN')),
  recipient_type VARCHAR(16)  NULL CHECK (recipient_type IN ('INDIVIDUAL', 'ORGANIZATION')),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE admins (
  admin_id   VARCHAR(16) PRIMARY KEY,
  user_id    VARCHAR(16) NOT NULL UNIQUE REFERENCES users (user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE clothing (
  cloth_id             VARCHAR(16)   PRIMARY KEY,
  donor_user_id        VARCHAR(16)   NOT NULL REFERENCES users (user_id),
  title                VARCHAR(160)  NOT NULL,
  category             VARCHAR(60)   NOT NULL,
  size                 VARCHAR(20)   NOT NULL,
  fit                  VARCHAR(20)   NOT NULL DEFAULT 'Unisex',
  "condition"          VARCHAR(10)   NOT NULL CHECK ("condition" = 'GOOD'),
  description          VARCHAR(2000) NOT NULL,
  image_url            VARCHAR(500)  NOT NULL,
  approval_status      VARCHAR(10)   NOT NULL DEFAULT 'PENDING'
                       CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  availability_status  VARCHAR(12)   NOT NULL DEFAULT 'UNAVAILABLE'
                       CHECK (availability_status IN ('AVAILABLE', 'UNAVAILABLE', 'RESERVED', 'DISTRIBUTED')),
  reviewed_by_admin_id VARCHAR(16)   NULL REFERENCES admins (admin_id),
  reviewed_at          TIMESTAMPTZ   NULL,
  review_remarks       VARCHAR(1000) NOT NULL DEFAULT '',
  created_at           TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX idx_clothing_market ON clothing (approval_status, availability_status, created_at);
CREATE INDEX idx_clothing_donor ON clothing (donor_user_id);

CREATE TABLE requests (
  request_id              VARCHAR(16)   PRIMARY KEY,
  recipient_user_id       VARCHAR(16)   NOT NULL REFERENCES users (user_id),
  cloth_id                VARCHAR(16)   NOT NULL REFERENCES clothing (cloth_id),
  request_date            TIMESTAMPTZ   NOT NULL DEFAULT now(),
  status                  VARCHAR(10)   NOT NULL DEFAULT 'PENDING'
                          CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'FULFILLED', 'CANCELLED')),
  message                 VARCHAR(1000) NOT NULL DEFAULT '',
  distribution_preference VARCHAR(10)   NOT NULL DEFAULT 'PICKUP'
                          CHECK (distribution_preference IN ('PICKUP', 'DELIVERY')),
  reviewed_by_admin_id    VARCHAR(16)   NULL REFERENCES admins (admin_id),
  reviewed_at             TIMESTAMPTZ   NULL,
  review_remarks          VARCHAR(1000) NOT NULL DEFAULT ''
);
CREATE INDEX idx_requests_recipient ON requests (recipient_user_id, request_date);
CREATE INDEX idx_requests_cloth ON requests (cloth_id, status);

CREATE TABLE distributions (
  dist_id             VARCHAR(16)   PRIMARY KEY,
  request_id          VARCHAR(16)   NOT NULL UNIQUE REFERENCES requests (request_id), -- 1:1
  handled_by_admin_id VARCHAR(16)   NOT NULL REFERENCES admins (admin_id),
  distribution_date   DATE          NOT NULL,
  quantity            INTEGER       NOT NULL DEFAULT 1,
  delivery_mode       VARCHAR(10)   NOT NULL DEFAULT 'PICKUP' CHECK (delivery_mode IN ('PICKUP', 'DELIVERY')),
  status              VARCHAR(12)   NOT NULL DEFAULT 'SCHEDULED'
                      CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED')),
  remarks             VARCHAR(1000) NOT NULL DEFAULT '',
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
  completed_at        TIMESTAMPTZ   NULL
);
