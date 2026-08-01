-- AlterTable
ALTER TABLE `orders` ADD COLUMN `client_order_id` VARCHAR(64) NULL,
    ADD COLUMN `client_payment_id` VARCHAR(64) NULL;

-- CreateTable
CREATE TABLE `billing_devices` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `device_code` VARCHAR(8) NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `platform` VARCHAR(20) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `last_seen_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `billing_devices_cafe_id_idx`(`cafe_id`),
    UNIQUE INDEX `billing_devices_cafe_id_device_code_key`(`cafe_id`, `device_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `orders_client_order_id_key` ON `orders`(`client_order_id`);

-- CreateIndex
CREATE UNIQUE INDEX `orders_client_payment_id_key` ON `orders`(`client_payment_id`);

-- AddForeignKey
ALTER TABLE `billing_devices` ADD CONSTRAINT `billing_devices_cafe_id_fkey` FOREIGN KEY (`cafe_id`) REFERENCES `cafes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

