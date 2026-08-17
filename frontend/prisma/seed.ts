import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const db = new PrismaClient()

async function main() {
  // Create platform admin
  const adminHash = await bcrypt.hash('Admin@123456', 12)
  const admin = await db.user.upsert({
    where: { email: 'admin@cafepro.com' },
    update: {},
    create: {
      name: 'Platform Admin',
      email: 'admin@cafepro.com',
      password_hash: adminHash,
      role: 'platform_admin',
      is_active: true,
    },
  })

  // Create a brand
  const brand = await db.cafeBrand.upsert({
    where: { slug: 'demo-brand' },
    update: {},
    create: {
      name: 'Demo Brand',
      slug: 'demo-brand',
      owner_user_id: admin.id,
      is_active: true,
    },
  })

  // Create a demo cafe
  const { randomBytes } = await import('crypto')
  const cafe = await db.cafe.upsert({
    where: { slug: 'demo-cafe' },
    update: {},
    create: {
      brand_id: brand.id,
      name: 'Demo Cafe',
      slug: 'demo-cafe',
      waiter_access_code: 'demo-cafe',
      admin_login_token: randomBytes(32).toString('hex'),
      is_active: true,
      plan_tier: 'trial',
    },
  })

  // Create cafe settings
  await db.cafeSettings.upsert({
    where: { cafe_id: cafe.id },
    update: {},
    create: {
      cafe_id: cafe.id,
      cafe_name: 'Demo Cafe',
      cafe_name_ne: 'डेमो क्याफे',
      vat_percentage: 13,
      currency: 'NPR',
      timezone: 'Asia/Kathmandu',
      customer_theme: {
        preset: 'classic',
        font: 'fraunces-satoshi',
        layout: 'hero-grid',
        primary: '#92400E',
        accent: '#F59E0B',
        background: '#FFFBF3',
        surface: '#FFFFFF',
        text: '#1C1208',
        radius: 'rounded',
        density: 'comfortable',
      },
      enabled_locales: ['en', 'ne'],
    },
  })

  // Create cafe owner
  const ownerHash = await bcrypt.hash('Owner@123456', 12)
  const owner = await db.user.upsert({
    where: { email: 'owner@democafe.com' },
    update: {},
    create: {
      name: 'Cafe Owner',
      email: 'owner@democafe.com',
      password_hash: ownerHash,
      role: 'cafe_owner',
      cafe_id: cafe.id,
      is_active: true,
    },
  })

  // Update brand owner
  await db.cafeBrand.update({ where: { id: brand.id }, data: { owner_user_id: owner.id } })

  // Create categories
  const categories = await Promise.all([
    db.category.upsert({
      where: { cafe_id_name_en: { cafe_id: cafe.id, name_en: 'Hot Drinks' } },
      update: {},
      create: { cafe_id: cafe.id, name_en: 'Hot Drinks', name_ne: 'तातो पेय', sort_order: 1 },
    }),
    db.category.upsert({
      where: { cafe_id_name_en: { cafe_id: cafe.id, name_en: 'Cold Drinks' } },
      update: {},
      create: { cafe_id: cafe.id, name_en: 'Cold Drinks', name_ne: 'चिसो पेय', sort_order: 2 },
    }),
    db.category.upsert({
      where: { cafe_id_name_en: { cafe_id: cafe.id, name_en: 'Snacks' } },
      update: {},
      create: { cafe_id: cafe.id, name_en: 'Snacks', name_ne: 'खाजा', sort_order: 3 },
    }),
  ])

  // Create menu items
  const menuItems = [
    { name_en: 'Espresso', name_ne: 'एस्प्रेसो', price: 150, category_id: categories[0].id },
    { name_en: 'Cappuccino', name_ne: 'क्यापुचिनो', price: 250, category_id: categories[0].id },
    { name_en: 'Latte', name_ne: 'लाटे', price: 280, category_id: categories[0].id },
    { name_en: 'Iced Coffee', name_ne: 'आइस्ड कफी', price: 300, category_id: categories[1].id },
    { name_en: 'Cold Brew', name_ne: 'कोल्ड ब्रु', price: 350, category_id: categories[1].id },
    { name_en: 'Croissant', name_ne: 'क्रोइसाँ', price: 200, category_id: categories[2].id },
    { name_en: 'Sandwich', name_ne: 'स्यान्डविच', price: 350, category_id: categories[2].id },
  ]

  for (const item of menuItems) {
    await db.menuItem.upsert({
      where: { id: `seed-${item.name_en.toLowerCase().replace(/\s/g, '-')}` },
      update: {},
      create: {
        id: `seed-${item.name_en.toLowerCase().replace(/\s/g, '-')}`,
        cafe_id: cafe.id,
        category_id: item.category_id,
        name_en: item.name_en,
        name_ne: item.name_ne,
        price: item.price,
        created_by: owner.id,
      },
    })
  }

  // Create tables
  for (let i = 1; i <= 5; i++) {
    await db.table.upsert({
      where: { cafe_id_name: { cafe_id: cafe.id, name: `Table ${i}` } },
      update: {},
      create: {
        cafe_id: cafe.id,
        name: `Table ${i}`,
        capacity: 4,
        qr_token: randomBytes(16).toString('hex'),
      },
    })
  }

  // Create streak milestones
  const milestones = [
    { day_number: 3, points_reward: 10 },
    { day_number: 7, points_reward: 25 },
    { day_number: 14, points_reward: 50 },
    { day_number: 30, points_reward: 100 },
  ]
  for (const m of milestones) {
    await db.streakMilestone.upsert({
      where: { day_number: m.day_number },
      update: {},
      create: m,
    })
  }

  console.log('Seed complete.')
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
