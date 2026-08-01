/**
 * Data Migration: PostgreSQL (Supabase) → MySQL (local)
 * Usage: npx tsx scripts/migrate-pg-to-mysql.ts
 * Prerequisites: npm install pg mysql2 @types/pg
 */

import pg from 'pg'
import mysql2 from 'mysql2/promise'

const PG_URL =
  process.env.PG_URL ??
  'postgresql://postgres.vczxzfbsdiqvubahrsrl:Prajwol090%23@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres'

const MYSQL_URL =
  process.env.DATABASE_URL ?? 'mysql://root:Prajwol090@localhost:3306/cafepro'

const pgPool = new pg.Pool({ connectionString: PG_URL, ssl: { rejectUnauthorized: false } })
let my: mysql2.Connection

function log(msg: string) { console.log(`[migrate] ${msg}`) }

async function pgq(sql: string) {
  return (await pgPool.query(sql)).rows
}

async function insert(table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const CHUNK = 50
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK)
    const ph = chunk.map(() => `(${cols.map(() => '?').join(',')})`).join(',')
    const vals = chunk.flatMap(r => cols.map(c => {
      const v = r[c]
      if (v === null || v === undefined) return null
      if (v instanceof Date) return v.toISOString().slice(0, 19).replace('T', ' ')
      if (typeof v === 'object') return JSON.stringify(v)
      return v
    }))
    await my.execute(
      `INSERT IGNORE INTO \`${table}\` (${cols.map(c => `\`${c}\``).join(',')}) VALUES ${ph}`,
      vals
    )
  }
}

async function main() {
  log('Connecting to MySQL...')
  my = await mysql2.createConnection(MYSQL_URL)
  await my.execute('SET FOREIGN_KEY_CHECKS = 0')

  try {
    log('Starting PostgreSQL → MySQL migration...')

    for (const [table, sql] of [
      ['cafe_brands', 'SELECT id,name,slug,owner_user_id,is_active,max_branches,created_at,updated_at FROM cafe_brands'],
      ['cafes', 'SELECT id,brand_id,name,slug,admin_login_token,is_active,plan_tier,plan_expires_at,max_tables,allow_translation,created_at FROM cafes'],
      ['cafe_requests', 'SELECT id,cafe_name,owner_name,owner_email,owner_phone,whatsapp_number,location,notes,table_count,requested_plan_tier,status,admin_message,reviewed_by,reviewed_at,created_at FROM cafe_requests'],
      ['users', 'SELECT id,name,email,password_hash,role,phone,is_active,can_view_analytics,failed_login_attempts,locked_until,last_login_at,password_changed_at,created_at,updated_at,cafe_id,staff_id FROM users'],
      ['password_history', 'SELECT id,user_id,password_hash,created_at FROM password_history'],
      ['cafe_settings', 'SELECT id,cafe_id,cafe_name,cafe_name_ne,description,address,phone,email,pan_number,vat_percentage,currency,receipt_footer_en,receipt_footer_ne,logo_url,customer_theme,timezone,esewa_id,khalti_public_key,enabled_locales FROM cafe_settings'],
      ['categories', 'SELECT id,cafe_id,name_en,name_ne,sort_order,is_active,created_at FROM categories'],
      ['menu_items', 'SELECT id,cafe_id,category_id,name_en,name_ne,description_en,description_ne,price,image_url,image_public_id,is_available,is_featured,is_todays_special,special_note,special_event_name,special_discount_type,special_discount_value,special_starts_at,special_ends_at,preparation_time_mins,created_at,updated_at,created_by FROM menu_items'],
      ['tables', 'SELECT id,cafe_id,name,capacity,floor,status,qr_token,qr_code_url,assigned_staff_id FROM tables'],
      ['discounts', 'SELECT id,cafe_id,code,type,value,min_order,max_uses,uses_count,valid_from,valid_to,is_active,customer_user_id FROM discounts'],
      ['orders', 'SELECT id,cafe_id,table_id,waiter_id,customer_user_id,customer_session_id,guest_session_id,customer_phone,status,order_type,subtotal,vat_amount,discount_amount,loyalty_discount_amount,loyalty_points_redeemed,loyalty_points_earned,grand_total,payment_method,payment_status,notes,kitchen_notes,discount_code,bill_number,created_at,updated_at,billed_at FROM orders'],
      ['order_items', 'SELECT id,order_id,menu_item_id,quantity,unit_price,subtotal,special_instructions,status,created_at FROM order_items'],
      ['kot', 'SELECT id,order_id,cafe_id,status,printed_at,acknowledged_at,completed_at FROM kot'],
      ['customers', 'SELECT id,cafe_id,user_id,name,phone,email,crm_note,crm_note_updated_at,crm_note_updated_by,khata_balance,total_visits,total_spent,loyalty_points,created_at FROM customers'],
      ['khata_transactions', 'SELECT id,customer_id,type,amount,description,staff_id,created_at FROM khata_transactions'],
      ['inventory', 'SELECT id,cafe_id,name,unit,current_stock,min_threshold,cost_per_unit,updated_at FROM inventory'],
      ['menu_item_inventory', 'SELECT menu_item_id,inventory_id,quantity_used FROM menu_item_inventory'],
      ['expenses', 'SELECT id,cafe_id,category,amount,description,vendor_name,payment_method,attachment_url,expense_date,created_by,created_at,updated_at FROM expenses'],
      ['audit_logs', 'SELECT id,actor_id,actor_role,actor_ip,actor_user_agent,action,resource_type,resource_id,old_value,new_value,status,created_at FROM audit_logs'],
      ['notifications', 'SELECT id,order_id,recipient_role,recipient_user_id,guest_session_id,event_type,title,message,status,read_at,delivered_at,acknowledged_at,escalated,delivery_attempts,last_delivery_attempt_at,created_at FROM notifications'],
      ['loyalty_rules', 'SELECT id,name,cafe_id,earn_rate,redeem_rate,minimum_points,max_discount_amount,max_discount_percent,points_expire_days,points_to_currency_ratio,is_active,created_by,created_at,updated_at FROM loyalty_rules'],
      ['loyalty_ledger', 'SELECT id,user_id,order_id,type,points,amount_npr,description,expires_at,created_at FROM loyalty_ledger'],
      ['reward_redemptions', 'SELECT id,user_id,order_id,rule_id,points_used,discount_amount,status,created_at,updated_at FROM reward_redemptions'],
      ['reviews', 'SELECT id,cafe_id,customer_user_id,order_id,menu_item_id,rating,comment,status,owner_reply,replied_by_id,replied_at,created_at,updated_at FROM reviews'],
      ['otp_codes', 'SELECT id,email,code,purpose,used,expires_at,created_at FROM otp_codes'],
      ['qr_scan_events', 'SELECT id,customer_user_id,table_id,session_id,qr_token,scanned_at FROM qr_scan_events'],
      ['customer_streaks', 'SELECT id,customer_user_id,current_streak,last_scan_date,longest_streak,total_check_ins,updated_at FROM customer_streaks'],
      ['streak_milestones', 'SELECT id,day_number,points_reward,is_active,reset_after,created_at FROM streak_milestones'],
    ] as [string, string][]) {
      try {
        const rows = await pgq(sql)
        if (!rows.length) { log(`${table}: 0 rows (skip)`); continue }
        await insert(table, rows)
        log(`${table}: ${rows.length} rows ✓`)
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        // Table may not exist in PG — skip gracefully
        if (msg.includes('does not exist') || msg.includes("doesn't exist")) {
          log(`${table}: table not found in source (skip)`)
        } else {
          throw e
        }
      }
    }

    // menu_translations and translation_logs (added later, may not exist)
    for (const [table, sql] of [
      ['menu_translations', 'SELECT id,entity_type,entity_id,locale,field,value,source,source_hash,created_at,updated_at FROM menu_translations'],
      ['translation_logs', 'SELECT id,timestamp,locale,char_count,source FROM translation_logs'],
    ] as [string, string][]) {
      try {
        const rows = await pgq(sql)
        if (!rows.length) { log(`${table}: 0 rows (skip)`); continue }
        await insert(table, rows)
        log(`${table}: ${rows.length} rows ✓`)
      } catch {
        log(`${table}: table not found in source (skip)`)
      }
    }

    log('✓ Migration complete!')
  } finally {
    await my.execute('SET FOREIGN_KEY_CHECKS = 1')
    await my.end()
    await pgPool.end()
  }
}

main().catch((e) => {
  console.error('[migrate] FATAL:', e)
  process.exit(1)
})
