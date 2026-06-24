"""Backfill Customer records with real order data and create missing ones."""
import asyncio
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import func, select

from app.core.database import AsyncSessionLocal
from app.models.domain import Customer, Order, OrderStatus, PaymentStatus, User, UserRole


async def backfill() -> None:
    async with AsyncSessionLocal() as db:
        # Gather real order stats per customer_user_id
        rows = (
            await db.execute(
                select(
                    Order.customer_user_id,
                    func.count(Order.id),
                    func.sum(Order.grand_total),
                )
                .where(Order.status.in_([OrderStatus.billed, OrderStatus.completed]))
                .where(Order.payment_status == PaymentStatus.paid)
                .where(Order.customer_user_id.isnot(None))
                .group_by(Order.customer_user_id)
            )
        ).all()

        updated = created = 0
        for user_id, visits, spent in rows:
            customer = (
                await db.execute(select(Customer).where(Customer.user_id == user_id))
            ).scalar_one_or_none()
            if customer:
                customer.total_visits = visits
                customer.total_spent = spent if spent else Decimal("0.00")
                updated += 1
            else:
                user = await db.get(User, user_id)
                if not user:
                    continue
                customer = Customer(
                    user_id=user_id,
                    name=user.name,
                    phone=user.phone or "",
                    email=user.email,
                    total_visits=visits,
                    total_spent=spent if spent else Decimal("0.00"),
                    khata_balance=Decimal("0.00"),
                    created_at=user.created_at or datetime.now(UTC),
                )
                db.add(customer)
                created += 1

        # Also ensure every User with role=customer has a Customer record
        all_customer_users = (
            await db.execute(
                select(User).where(User.role == UserRole.customer)
            )
        ).scalars().all()

        for user in all_customer_users:
            exists = (
                await db.execute(
                    select(Customer).where(Customer.user_id == user.id)
                )
            ).scalar_one_or_none()
            if not exists:
                customer = Customer(
                    user_id=user.id,
                    name=user.name,
                    phone=user.phone or "",
                    email=user.email,
                    total_visits=0,
                    total_spent=Decimal("0.00"),
                    khata_balance=Decimal("0.00"),
                    created_at=user.created_at or datetime.now(UTC),
                )
                db.add(customer)
                created += 1

        await db.commit()
        print(f"Updated {updated} existing customer records, created {created} new ones.")


if __name__ == "__main__":
    asyncio.run(backfill())
