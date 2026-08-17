ALTER TABLE `cafes` ADD COLUMN `waiter_access_code` VARCHAR(32) NULL;

UPDATE `cafes`
SET `waiter_access_code` = LOWER(REGEXP_REPLACE(SUBSTRING(`slug`, 1, 32), '[^a-zA-Z0-9-]', '-'))
WHERE `waiter_access_code` IS NULL;

UPDATE `cafes` c
JOIN (
  SELECT id, CONCAT(SUBSTRING(waiter_access_code, 1, 27), '-', LEFT(REPLACE(id, '-', ''), 4)) AS code
  FROM cafes
) x ON x.id = c.id
SET c.waiter_access_code = LEFT(x.code, 32);

ALTER TABLE `cafes` MODIFY COLUMN `waiter_access_code` VARCHAR(32) NOT NULL;
CREATE UNIQUE INDEX `cafes_waiter_access_code_key` ON `cafes`(`waiter_access_code`);
