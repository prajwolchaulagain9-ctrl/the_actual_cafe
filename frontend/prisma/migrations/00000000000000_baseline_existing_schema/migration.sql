-- CreateTable
CREATE TABLE `audit_logs` (
    `id` VARCHAR(191) NOT NULL,
    `actor_id` VARCHAR(191) NULL,
    `actor_role` VARCHAR(20) NULL,
    `actor_ip` VARCHAR(64) NULL,
    `actor_user_agent` VARCHAR(255) NULL,
    `action` VARCHAR(100) NOT NULL,
    `resource_type` VARCHAR(100) NULL,
    `resource_id` VARCHAR(100) NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `status` ENUM('success', 'failure') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_action_idx`(`action` ASC),
    INDEX `audit_logs_actor_id_idx`(`actor_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_brands` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `owner_user_id` VARCHAR(191) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `max_branches` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `cafe_brands_owner_user_id_idx`(`owner_user_id` ASC),
    UNIQUE INDEX `cafe_brands_slug_key`(`slug` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_requests` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_name` VARCHAR(100) NOT NULL,
    `owner_name` VARCHAR(100) NOT NULL,
    `owner_email` VARCHAR(255) NOT NULL,
    `owner_phone` VARCHAR(15) NULL,
    `whatsapp_number` VARCHAR(32) NULL,
    `location` VARCHAR(255) NULL,
    `notes` VARCHAR(1000) NULL,
    `table_count` INTEGER NULL,
    `requested_plan_tier` VARCHAR(20) NOT NULL DEFAULT 'trial',
    `status` ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
    `admin_message` VARCHAR(500) NULL,
    `reviewed_by` VARCHAR(191) NULL,
    `reviewed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cafe_requests_owner_email_idx`(`owner_email` ASC),
    INDEX `cafe_requests_status_idx`(`status` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafe_settings` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cafe_id` VARCHAR(191) NOT NULL,
    `cafe_name` VARCHAR(100) NOT NULL,
    `cafe_name_ne` VARCHAR(100) NULL,
    `description` VARCHAR(500) NULL,
    `address` VARCHAR(255) NULL,
    `phone` VARCHAR(10) NULL,
    `email` VARCHAR(255) NULL,
    `pan_number` TEXT NULL,
    `vat_percentage` DECIMAL(5, 2) NOT NULL DEFAULT 13.00,
    `currency` VARCHAR(3) NOT NULL DEFAULT 'NPR',
    `receipt_footer_en` VARCHAR(500) NULL,
    `receipt_footer_ne` VARCHAR(500) NULL,
    `logo_url` VARCHAR(500) NULL,
    `image_url` VARCHAR(500) NULL,
    `image_public_id` VARCHAR(255) NULL,
    `customer_theme` JSON NOT NULL,
    `timezone` VARCHAR(50) NOT NULL DEFAULT 'Asia/Kathmandu',
    `esewa_id` TEXT NULL,
    `khalti_public_key` TEXT NULL,
    `enabled_locales` JSON NOT NULL,

    INDEX `cafe_settings_cafe_id_idx`(`cafe_id` ASC),
    UNIQUE INDEX `cafe_settings_cafe_id_key`(`cafe_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cafes` (
    `id` VARCHAR(191) NOT NULL,
    `brand_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `admin_login_token` VARCHAR(64) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `plan_tier` VARCHAR(20) NOT NULL DEFAULT 'trial',
    `plan_expires_at` DATETIME(3) NULL,
    `max_tables` INTEGER NULL,
    `allow_translation` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `cafes_admin_login_token_key`(`admin_login_token` ASC),
    INDEX `cafes_brand_id_idx`(`brand_id` ASC),
    UNIQUE INDEX `cafes_slug_key`(`slug` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `name_en` VARCHAR(100) NOT NULL,
    `name_ne` VARCHAR(100) NOT NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `categories_cafe_id_idx`(`cafe_id` ASC),
    UNIQUE INDEX `categories_cafe_id_name_en_key`(`cafe_id` ASC, `name_en` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `coupons` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `customer_id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(30) NOT NULL,
    `discount_amount` DECIMAL(10, 2) NOT NULL,
    `is_used` BOOLEAN NOT NULL DEFAULT false,
    `used_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `coupons_cafe_id_idx`(`cafe_id` ASC),
    INDEX `coupons_code_idx`(`code` ASC),
    UNIQUE INDEX `coupons_code_key`(`code` ASC),
    INDEX `coupons_customer_id_idx`(`customer_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_streaks` (
    `id` VARCHAR(191) NOT NULL,
    `customer_user_id` VARCHAR(191) NOT NULL,
    `current_streak` INTEGER NOT NULL DEFAULT 0,
    `last_scan_date` DATETIME(3) NULL,
    `longest_streak` INTEGER NOT NULL DEFAULT 0,
    `total_check_ins` INTEGER NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customer_streaks_customer_user_id_idx`(`customer_user_id` ASC),
    UNIQUE INDEX `customer_streaks_customer_user_id_key`(`customer_user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customers` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `name` VARCHAR(100) NULL,
    `phone` VARCHAR(10) NOT NULL,
    `email` VARCHAR(255) NULL,
    `loyalty_points` INTEGER NOT NULL DEFAULT 0,
    `crm_note` VARCHAR(2000) NULL,
    `crm_note_updated_at` DATETIME(3) NULL,
    `crm_note_updated_by` VARCHAR(100) NULL,
    `khata_balance` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `total_visits` INTEGER NOT NULL DEFAULT 0,
    `total_spent` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `customers_cafe_id_idx`(`cafe_id` ASC),
    INDEX `customers_phone_idx`(`phone` ASC),
    UNIQUE INDEX `customers_phone_key`(`phone` ASC),
    UNIQUE INDEX `customers_user_id_key`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `discounts` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(20) NOT NULL,
    `type` ENUM('percentage', 'flat') NOT NULL,
    `value` DECIMAL(10, 2) NOT NULL,
    `min_order` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `max_uses` INTEGER NULL,
    `uses_count` INTEGER NOT NULL DEFAULT 0,
    `valid_from` DATETIME(3) NOT NULL,
    `valid_to` DATETIME(3) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `customer_user_id` VARCHAR(191) NULL,

    UNIQUE INDEX `discounts_cafe_id_code_key`(`cafe_id` ASC, `code` ASC),
    INDEX `discounts_cafe_id_idx`(`cafe_id` ASC),
    INDEX `discounts_code_idx`(`code` ASC),
    INDEX `discounts_customer_user_id_idx`(`customer_user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expenses` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `category` ENUM('ingredients', 'utilities', 'rent', 'salaries', 'delivery', 'repairs', 'marketing', 'miscellaneous') NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `description` VARCHAR(500) NULL,
    `vendor_name` VARCHAR(100) NULL,
    `payment_method` VARCHAR(30) NULL,
    `attachment_url` VARCHAR(500) NULL,
    `expense_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_by` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `expenses_cafe_id_idx`(`cafe_id` ASC),
    INDEX `expenses_category_idx`(`category` ASC),
    INDEX `expenses_created_by_idx`(`created_by` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `unit` VARCHAR(30) NOT NULL,
    `current_stock` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `min_threshold` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `cost_per_unit` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `inventory_cafe_id_idx`(`cafe_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `khata_transactions` (
    `id` VARCHAR(191) NOT NULL,
    `customer_id` VARCHAR(191) NOT NULL,
    `type` ENUM('charge', 'payment', 'adjustment') NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `description` VARCHAR(500) NULL,
    `staff_id` VARCHAR(191) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `khata_transactions_customer_id_idx`(`customer_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `kot` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'pending',
    `printed_at` DATETIME(3) NULL,
    `acknowledged_at` DATETIME(3) NULL,
    `completed_at` DATETIME(3) NULL,

    INDEX `kot_cafe_id_idx`(`cafe_id` ASC),
    INDEX `kot_order_id_idx`(`order_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_ledger` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NULL,
    `type` ENUM('earn', 'redeem', 'adjustment', 'expire') NOT NULL,
    `points` INTEGER NOT NULL,
    `amount_npr` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `description` VARCHAR(255) NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `loyalty_ledger_order_id_idx`(`order_id` ASC),
    INDEX `loyalty_ledger_user_id_idx`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `loyalty_rules` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NULL,
    `name` VARCHAR(100) NOT NULL DEFAULT 'Platform loyalty',
    `earn_rate` DECIMAL(8, 4) NOT NULL DEFAULT 0.0100,
    `redeem_rate` DECIMAL(8, 4) NOT NULL DEFAULT 1.0000,
    `points_to_currency_ratio` DECIMAL(8, 4) NOT NULL DEFAULT 1.0000,
    `minimum_points` INTEGER NOT NULL DEFAULT 100,
    `max_discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 500.00,
    `max_discount_percent` DECIMAL(5, 2) NOT NULL DEFAULT 20.00,
    `points_expire_days` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `loyalty_rules_cafe_id_idx`(`cafe_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_item_inventory` (
    `menu_item_id` VARCHAR(191) NOT NULL,
    `inventory_id` VARCHAR(191) NOT NULL,
    `quantity_used` DECIMAL(10, 2) NOT NULL,

    INDEX `menu_item_inventory_inventory_id_fkey`(`inventory_id` ASC),
    PRIMARY KEY (`menu_item_id` ASC, `inventory_id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_items` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `category_id` VARCHAR(191) NOT NULL,
    `name_en` VARCHAR(100) NOT NULL,
    `name_ne` VARCHAR(100) NOT NULL,
    `description_en` VARCHAR(500) NULL,
    `description_ne` VARCHAR(500) NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `image_url` VARCHAR(500) NULL,
    `image_public_id` VARCHAR(255) NULL,
    `is_available` BOOLEAN NOT NULL DEFAULT true,
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `is_todays_special` BOOLEAN NOT NULL DEFAULT false,
    `special_note` VARCHAR(200) NULL,
    `special_event_name` VARCHAR(100) NULL,
    `special_discount_type` VARCHAR(20) NULL,
    `special_discount_value` DECIMAL(10, 2) NULL,
    `special_starts_at` DATETIME(3) NULL,
    `special_ends_at` DATETIME(3) NULL,
    `preparation_time_mins` INTEGER NOT NULL DEFAULT 10,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `created_by` VARCHAR(191) NOT NULL,

    INDEX `menu_items_cafe_id_idx`(`cafe_id` ASC),
    INDEX `menu_items_category_id_idx`(`category_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `menu_translations` (
    `id` VARCHAR(191) NOT NULL,
    `entity_type` VARCHAR(20) NOT NULL,
    `entity_id` VARCHAR(191) NOT NULL,
    `locale` VARCHAR(10) NOT NULL,
    `field` VARCHAR(20) NOT NULL,
    `value` TEXT NOT NULL,
    `source` VARCHAR(20) NOT NULL DEFAULT 'google_translate',
    `source_hash` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `menu_translations_entity_id_idx`(`entity_id` ASC),
    UNIQUE INDEX `menu_translations_entity_type_entity_id_locale_field_key`(`entity_type` ASC, `entity_id` ASC, `locale` ASC, `field` ASC),
    INDEX `menu_translations_locale_idx`(`locale` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NULL,
    `recipient_role` ENUM('staff', 'waiter', 'kitchen_staff', 'customer') NULL,
    `recipient_user_id` VARCHAR(191) NULL,
    `guest_session_id` VARCHAR(128) NULL,
    `event_type` VARCHAR(80) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `message` VARCHAR(500) NOT NULL,
    `status` ENUM('pending', 'delivered', 'acknowledged') NOT NULL DEFAULT 'pending',
    `read_at` DATETIME(3) NULL,
    `delivered_at` DATETIME(3) NULL,
    `acknowledged_at` DATETIME(3) NULL,
    `escalated` BOOLEAN NOT NULL DEFAULT false,
    `delivery_attempts` INTEGER NOT NULL DEFAULT 0,
    `last_delivery_attempt_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_created_at_idx`(`created_at` ASC),
    INDEX `notifications_event_type_idx`(`event_type` ASC),
    INDEX `notifications_guest_session_id_idx`(`guest_session_id` ASC),
    INDEX `notifications_order_id_idx`(`order_id` ASC),
    INDEX `notifications_recipient_role_idx`(`recipient_role` ASC),
    INDEX `notifications_recipient_user_id_idx`(`recipient_user_id` ASC),
    INDEX `notifications_status_idx`(`status` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NOT NULL,
    `menu_item_id` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `subtotal` DECIMAL(10, 2) NOT NULL,
    `special_instructions` VARCHAR(200) NULL,
    `status` ENUM('pending', 'preparing', 'ready', 'served') NOT NULL DEFAULT 'pending',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_items_menu_item_id_fkey`(`menu_item_id` ASC),
    INDEX `order_items_order_id_idx`(`order_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `table_id` VARCHAR(191) NULL,
    `waiter_id` VARCHAR(191) NULL,
    `customer_user_id` VARCHAR(191) NULL,
    `customer_session_id` VARCHAR(128) NULL,
    `guest_session_id` VARCHAR(128) NULL,
    `customer_phone` VARCHAR(20) NULL,
    `status` ENUM('pending', 'confirmed', 'preparing', 'ready', 'served', 'billed', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
    `order_type` ENUM('dine_in', 'takeaway') NOT NULL,
    `subtotal` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `vat_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `loyalty_discount_amount` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `loyalty_points_redeemed` INTEGER NOT NULL DEFAULT 0,
    `loyalty_points_earned` INTEGER NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `payment_method` ENUM('cash', 'card', 'esewa', 'khalti', 'khata', 'bank') NULL,
    `payment_status` ENUM('unpaid', 'paid', 'partial') NOT NULL DEFAULT 'unpaid',
    `notes` VARCHAR(500) NULL,
    `kitchen_notes` VARCHAR(500) NULL,
    `discount_code` VARCHAR(191) NULL,
    `bill_number` VARCHAR(20) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `billed_at` DATETIME(3) NULL,

    UNIQUE INDEX `orders_bill_number_key`(`bill_number` ASC),
    INDEX `orders_cafe_id_idx`(`cafe_id` ASC),
    INDEX `orders_customer_session_id_idx`(`customer_session_id` ASC),
    INDEX `orders_customer_user_id_idx`(`customer_user_id` ASC),
    INDEX `orders_guest_session_id_idx`(`guest_session_id` ASC),
    INDEX `orders_table_id_idx`(`table_id` ASC),
    INDEX `orders_waiter_id_idx`(`waiter_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otp_codes` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `code` VARCHAR(6) NOT NULL,
    `purpose` VARCHAR(50) NOT NULL,
    `used` BOOLEAN NOT NULL DEFAULT false,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `otp_codes_email_idx`(`email` ASC),
    INDEX `otp_codes_email_purpose_idx`(`email` ASC, `purpose` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `password_history` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `password_history_user_id_idx`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `push_subscriptions` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `endpoint` VARCHAR(512) NOT NULL,
    `p256dh` VARCHAR(255) NOT NULL,
    `auth` VARCHAR(255) NOT NULL,
    `user_agent` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `push_subscriptions_endpoint_key`(`endpoint` ASC),
    INDEX `push_subscriptions_user_id_idx`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `qr_scan_events` (
    `id` VARCHAR(191) NOT NULL,
    `customer_user_id` VARCHAR(191) NULL,
    `table_id` VARCHAR(191) NULL,
    `session_id` VARCHAR(128) NULL,
    `qr_token` VARCHAR(32) NULL,
    `scanned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `qr_scan_events_customer_user_id_idx`(`customer_user_id` ASC),
    INDEX `qr_scan_events_scanned_at_idx`(`scanned_at` ASC),
    INDEX `qr_scan_events_table_id_idx`(`table_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reviews` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `customer_user_id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NULL,
    `menu_item_id` VARCHAR(191) NULL,
    `rating` INTEGER NOT NULL,
    `comment` VARCHAR(1000) NOT NULL,
    `status` ENUM('pending', 'published', 'hidden') NOT NULL DEFAULT 'published',
    `owner_reply` VARCHAR(1000) NULL,
    `replied_by_id` VARCHAR(191) NULL,
    `replied_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reviews_cafe_id_idx`(`cafe_id` ASC),
    INDEX `reviews_customer_user_id_idx`(`customer_user_id` ASC),
    INDEX `reviews_menu_item_id_idx`(`menu_item_id` ASC),
    INDEX `reviews_order_id_idx`(`order_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reward_redemptions` (
    `id` VARCHAR(191) NOT NULL,
    `user_id` VARCHAR(191) NOT NULL,
    `order_id` VARCHAR(191) NOT NULL,
    `rule_id` VARCHAR(191) NULL,
    `points_used` INTEGER NOT NULL,
    `discount_amount` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('pending', 'applied', 'reversed') NOT NULL DEFAULT 'pending',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `reward_redemptions_order_id_idx`(`order_id` ASC),
    INDEX `reward_redemptions_user_id_idx`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `streak_milestones` (
    `id` VARCHAR(191) NOT NULL,
    `day_number` INTEGER NOT NULL,
    `points_reward` INTEGER NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `reset_after` INTEGER NOT NULL DEFAULT 7,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `streak_milestones_day_number_key`(`day_number` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tables` (
    `id` VARCHAR(191) NOT NULL,
    `cafe_id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `capacity` INTEGER NOT NULL,
    `floor` VARCHAR(50) NULL,
    `status` ENUM('available', 'occupied', 'reserved', 'cleaning') NOT NULL DEFAULT 'available',
    `qr_token` VARCHAR(32) NOT NULL,
    `qr_code_url` VARCHAR(500) NULL,
    `assigned_staff_id` VARCHAR(191) NULL,

    INDEX `tables_assigned_staff_id_idx`(`assigned_staff_id` ASC),
    INDEX `tables_cafe_id_idx`(`cafe_id` ASC),
    UNIQUE INDEX `tables_cafe_id_name_key`(`cafe_id` ASC, `name` ASC),
    UNIQUE INDEX `tables_qr_token_key`(`qr_token` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `translation_logs` (
    `id` VARCHAR(191) NOT NULL,
    `timestamp` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `locale` VARCHAR(10) NOT NULL,
    `char_count` INTEGER NOT NULL,
    `source` VARCHAR(30) NOT NULL DEFAULT 'google_translate',

    INDEX `translation_logs_timestamp_idx`(`timestamp` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('platform_admin', 'cafe_owner', 'branch_admin', 'admin', 'staff', 'waiter', 'kitchen_staff', 'cashier', 'customer') NOT NULL,
    `phone` VARCHAR(10) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `can_view_analytics` BOOLEAN NOT NULL DEFAULT false,
    `failed_login_attempts` INTEGER NOT NULL DEFAULT 0,
    `locked_until` DATETIME(3) NULL,
    `last_login_at` DATETIME(3) NULL,
    `password_changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `force_password_change` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `cafe_id` VARCHAR(191) NULL,
    `staff_id` VARCHAR(20) NULL,

    INDEX `users_cafe_id_idx`(`cafe_id` ASC),
    UNIQUE INDEX `users_email_key`(`email` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cafe_brands` ADD CONSTRAINT `cafe_brands_owner_user_id_fkey` FOREIGN KEY (`owner_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cafe_settings` ADD CONSTRAINT `cafe_settings_cafe_id_fkey` FOREIGN KEY (`cafe_id`) REFERENCES `cafes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cafes` ADD CONSTRAINT `cafes_brand_id_fkey` FOREIGN KEY (`brand_id`) REFERENCES `cafe_brands`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customers` ADD CONSTRAINT `customers_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `khata_transactions` ADD CONSTRAINT `khata_transactions_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `kot` ADD CONSTRAINT `kot_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_ledger` ADD CONSTRAINT `loyalty_ledger_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `loyalty_ledger` ADD CONSTRAINT `loyalty_ledger_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_item_inventory` ADD CONSTRAINT `menu_item_inventory_inventory_id_fkey` FOREIGN KEY (`inventory_id`) REFERENCES `inventory`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_item_inventory` ADD CONSTRAINT `menu_item_inventory_menu_item_id_fkey` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `menu_items` ADD CONSTRAINT `menu_items_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_recipient_user_id_fkey` FOREIGN KEY (`recipient_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_menu_item_id_fkey` FOREIGN KEY (`menu_item_id`) REFERENCES `menu_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_user_id_fkey` FOREIGN KEY (`customer_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_table_id_fkey` FOREIGN KEY (`table_id`) REFERENCES `tables`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_waiter_id_fkey` FOREIGN KEY (`waiter_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `password_history` ADD CONSTRAINT `password_history_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `push_subscriptions` ADD CONSTRAINT `push_subscriptions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_customer_user_id_fkey` FOREIGN KEY (`customer_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `reward_redemptions` ADD CONSTRAINT `reward_redemptions_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tables` ADD CONSTRAINT `tables_assigned_staff_id_fkey` FOREIGN KEY (`assigned_staff_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_cafe_id_fkey` FOREIGN KEY (`cafe_id`) REFERENCES `cafes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

