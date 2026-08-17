ALTER TABLE `users` ADD COLUMN `is_available` BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE `users` ADD COLUMN `availability_updated_at` DATETIME(3) NULL;
ALTER TABLE `notifications` ADD COLUMN `acknowledged_by_user_id` VARCHAR(191) NULL;
ALTER TABLE `fcm_tokens` ADD COLUMN `device_id` VARCHAR(128) NULL;
CREATE TABLE `device_sessions` (
  `id` VARCHAR(191) NOT NULL,
  `user_id` VARCHAR(191) NOT NULL,
  `device_id` VARCHAR(128) NOT NULL,
  `label` VARCHAR(100) NULL,
  `platform` VARCHAR(20) NULL,
  `refresh_hash` VARCHAR(128) NOT NULL,
  `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `revoked_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `device_sessions_user_device_key` (`user_id`,`device_id`),
  KEY `device_sessions_user_id_idx` (`user_id`),
  KEY `device_sessions_device_id_idx` (`device_id`),
  CONSTRAINT `device_sessions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX `notifications_acknowledged_by_user_id_idx` ON `notifications`(`acknowledged_by_user_id`);
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_acknowledged_by_user_id_fkey` FOREIGN KEY (`acknowledged_by_user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
