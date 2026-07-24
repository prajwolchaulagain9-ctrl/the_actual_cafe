import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from app.models.base import Base


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


class UserRole(str, enum.Enum):
    platform_admin = "platform_admin"
    cafe_owner = "cafe_owner"
    branch_admin = "branch_admin"
    admin = "admin"
    staff = "staff"
    waiter = "waiter"
    kitchen_staff = "kitchen_staff"
    cashier = "cashier"
    customer = "customer"


class CafeRequestStatus(str, enum.Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


class TableStatus(str, enum.Enum):
    available = "available"
    occupied = "occupied"
    reserved = "reserved"
    cleaning = "cleaning"


class OrderStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    preparing = "preparing"
    ready = "ready"
    served = "served"
    billed = "billed"
    completed = "completed"
    cancelled = "cancelled"


class OrderType(str, enum.Enum):
    dine_in = "dine_in"
    takeaway = "takeaway"


class PaymentMethod(str, enum.Enum):
    cash = "cash"
    card = "card"
    esewa = "esewa"
    khalti = "khalti"
    khata = "khata"
    bank = "bank"


class PaymentStatus(str, enum.Enum):
    unpaid = "unpaid"
    paid = "paid"
    partial = "partial"


class OrderItemStatus(str, enum.Enum):
    pending = "pending"
    preparing = "preparing"
    ready = "ready"
    served = "served"


class KhataTransactionType(str, enum.Enum):
    charge = "charge"
    payment = "payment"
    adjustment = "adjustment"


class ExpenseCategory(str, enum.Enum):
    ingredients = "ingredients"
    utilities = "utilities"
    rent = "rent"
    salaries = "salaries"
    delivery = "delivery"
    repairs = "repairs"
    marketing = "marketing"
    miscellaneous = "miscellaneous"


class DiscountType(str, enum.Enum):
    percentage = "percentage"
    flat = "flat"


class AuditStatus(str, enum.Enum):
    success = "success"
    failure = "failure"


class NotificationRecipientRole(str, enum.Enum):
    staff = "staff"
    waiter = "waiter"        # kept for DB compatibility with existing rows
    kitchen_staff = "kitchen_staff"  # kept for DB compatibility with existing rows
    customer = "customer"


class NotificationStatus(str, enum.Enum):
    pending = "pending"
    delivered = "delivered"
    acknowledged = "acknowledged"


class LoyaltyLedgerType(str, enum.Enum):
    earn = "earn"
    redeem = "redeem"
    adjustment = "adjustment"
    expire = "expire"


class RewardRedemptionStatus(str, enum.Enum):
    pending = "pending"
    applied = "applied"
    reversed = "reversed"


class ReviewStatus(str, enum.Enum):
    pending = "pending"
    published = "published"
    hidden = "hidden"


class CafeBrand(Base):
    __tablename__ = "cafe_brands"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    owner_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    max_branches: Mapped[int | None] = mapped_column(Integer, nullable=True)  # None = unlimited
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )

    cafes: Mapped[list["Cafe"]] = relationship(back_populates="brand")


class Cafe(Base):
    __tablename__ = "cafes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    brand_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafe_brands.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), nullable=False, unique=True, index=True)
    admin_login_token: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    plan_tier: Mapped[str] = mapped_column(String(20), nullable=False, default="trial")
    plan_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    max_tables: Mapped[int | None] = mapped_column(Integer, nullable=True)  # None = unlimited
    allow_translation: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    brand: Mapped["CafeBrand"] = relationship(back_populates="cafes")
    users: Mapped[list["User"]] = relationship(back_populates="cafe")
    settings: Mapped["CafeSettings | None"] = relationship(back_populates="cafe", uselist=False)



class CafeRequest(Base):
    __tablename__ = "cafe_requests"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_name: Mapped[str] = mapped_column(String(100), nullable=False)
    owner_name: Mapped[str] = mapped_column(String(100), nullable=False)
    owner_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    owner_phone: Mapped[str | None] = mapped_column(String(15))
    whatsapp_number: Mapped[str | None] = mapped_column(String(32))
    location: Mapped[str | None] = mapped_column(String(255))
    notes: Mapped[str | None] = mapped_column(String(1000))
    table_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    requested_plan_tier: Mapped[str] = mapped_column(String(20), nullable=False, default="trial")
    status: Mapped[CafeRequestStatus] = mapped_column(
        Enum(CafeRequestStatus, name="cafe_request_status"),
        nullable=False,
        default=CafeRequestStatus.pending,
        index=True,
    )
    admin_message: Mapped[str | None] = mapped_column(String(500))
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    @validates("owner_email")
    def normalize_owner_email(self, _: str, value: str) -> str:
        return value.strip().lower()


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, name="user_role"), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(10))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    can_view_analytics: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    failed_login_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    password_changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )
    cafe_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("cafes.id"), nullable=True, index=True)
    staff_id: Mapped[str | None] = mapped_column(String(20), nullable=True)

    cafe: Mapped["Cafe | None"] = relationship(back_populates="users")
    password_history: Mapped[list["PasswordHistory"]] = relationship(back_populates="user")
    customer_orders: Mapped[list["Order"]] = relationship(foreign_keys="Order.customer_user_id", back_populates="customer_user")
    loyalty_ledger: Mapped[list["LoyaltyLedger"]] = relationship(back_populates="user")
    reviews: Mapped[list["Review"]] = relationship(foreign_keys="Review.customer_user_id", back_populates="customer_user")

    @validates("email")
    def normalize_email(self, _: str, value: str) -> str:
        return value.strip().lower()

    @property
    def is_locked(self) -> bool:
        return bool(self.locked_until and self.locked_until > now_utc())


class PasswordHistory(Base):
    __tablename__ = "password_history"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    user: Mapped[User] = relationship(back_populates="password_history")


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    name_en: Mapped[str] = mapped_column(String(100), nullable=False)
    name_ne: Mapped[str] = mapped_column(String(100), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    cafe: Mapped["Cafe"] = relationship()
    menu_items: Mapped[list["MenuItem"]] = relationship(back_populates="category")

    __table_args__ = (UniqueConstraint("cafe_id", "name_en", name="uq_categories_cafe_name_en"),)


class MenuItem(Base):
    __tablename__ = "menu_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("categories.id"), nullable=False, index=True)
    name_en: Mapped[str] = mapped_column(String(100), nullable=False)
    name_ne: Mapped[str] = mapped_column(String(100), nullable=False)
    description_en: Mapped[str | None] = mapped_column(String(500))
    description_ne: Mapped[str | None] = mapped_column(String(500))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(500))
    image_public_id: Mapped[str | None] = mapped_column(String(255))
    is_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_todays_special: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    special_note: Mapped[str | None] = mapped_column(String(200))
    special_event_name: Mapped[str | None] = mapped_column(String(100))
    special_discount_type: Mapped[str | None] = mapped_column(String(20))
    special_discount_value: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    special_starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    special_ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    preparation_time_mins: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )
    created_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)

    category: Mapped[Category] = relationship(back_populates="menu_items")

    __table_args__ = (
        CheckConstraint("price >= 0.01 AND price <= 99999.99", name="ck_menu_items_price_range"),
        CheckConstraint("preparation_time_mins >= 0", name="ck_menu_items_prep_nonnegative"),
        CheckConstraint("special_discount_type IS NULL OR special_discount_type IN ('percentage', 'flat')", name="ck_menu_items_special_discount_type"),
        CheckConstraint("special_discount_value IS NULL OR special_discount_value > 0", name="ck_menu_items_special_discount_positive"),
    )


class Table(Base):
    __tablename__ = "tables"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    floor: Mapped[str | None] = mapped_column(String(50))
    status: Mapped[TableStatus] = mapped_column(
        Enum(TableStatus, name="table_status"), nullable=False, default=TableStatus.available
    )
    qr_token: Mapped[str] = mapped_column(String(32), nullable=False, unique=True, index=True)
    qr_code_url: Mapped[str | None] = mapped_column(String(500))
    assigned_staff_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    assigned_staff: Mapped["User | None"] = relationship(foreign_keys=[assigned_staff_id])

    __table_args__ = (
        CheckConstraint("capacity > 0", name="ck_tables_capacity_positive"),
        UniqueConstraint("cafe_id", "name", name="uq_tables_cafe_name"),
    )


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    table_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("tables.id"), index=True)
    waiter_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    customer_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    customer_session_id: Mapped[str | None] = mapped_column(String(128), index=True)
    guest_session_id: Mapped[str | None] = mapped_column(String(128), index=True)
    customer_phone: Mapped[str | None] = mapped_column(String(20))
    status: Mapped[OrderStatus] = mapped_column(
        Enum(OrderStatus, name="order_status"), nullable=False, default=OrderStatus.pending
    )
    order_type: Mapped[OrderType] = mapped_column(Enum(OrderType, name="order_type"), nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    vat_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    loyalty_discount_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    loyalty_points_redeemed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    loyalty_points_earned: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    grand_total: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    payment_method: Mapped[PaymentMethod | None] = mapped_column(Enum(PaymentMethod, name="payment_method"))
    payment_status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="payment_status"), nullable=False, default=PaymentStatus.unpaid
    )
    notes: Mapped[str | None] = mapped_column(String(500))
    kitchen_notes: Mapped[str | None] = mapped_column(String(500))
    discount_code: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("discounts.id"))
    bill_number: Mapped[str | None] = mapped_column(String(20), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )
    billed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    table: Mapped[Table | None] = relationship()
    waiter: Mapped[User | None] = relationship(foreign_keys=[waiter_id])
    customer_user: Mapped[User | None] = relationship(foreign_keys=[customer_user_id], back_populates="customer_orders")
    items: Mapped[list["OrderItem"]] = relationship(back_populates="order")
    loyalty_ledger: Mapped[list["LoyaltyLedger"]] = relationship(back_populates="order")
    reward_redemptions: Mapped[list["RewardRedemption"]] = relationship(back_populates="order")
    notifications: Mapped[list["Notification"]] = relationship(back_populates="order")

    __table_args__ = (
        CheckConstraint("subtotal >= 0", name="ck_orders_subtotal_nonnegative"),
        CheckConstraint("vat_amount >= 0", name="ck_orders_vat_nonnegative"),
        CheckConstraint("discount_amount >= 0", name="ck_orders_discount_nonnegative"),
        CheckConstraint("loyalty_discount_amount >= 0", name="ck_orders_loyalty_discount_nonnegative"),
        CheckConstraint("loyalty_points_redeemed >= 0", name="ck_orders_loyalty_points_redeemed_nonnegative"),
        CheckConstraint("loyalty_points_earned >= 0", name="ck_orders_loyalty_points_earned_nonnegative"),
        CheckConstraint("grand_total >= 0", name="ck_orders_grand_total_nonnegative"),
        Index("ix_orders_created_status", "created_at", "status"),
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    menu_item_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("menu_items.id"), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    subtotal: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    special_instructions: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[OrderItemStatus] = mapped_column(
        Enum(OrderItemStatus, name="order_item_status"), nullable=False, default=OrderItemStatus.pending
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    order: Mapped[Order] = relationship(back_populates="items")
    menu_item: Mapped[MenuItem] = relationship()

    __table_args__ = (
        CheckConstraint("quantity >= 1 AND quantity <= 99", name="ck_order_items_quantity_range"),
        CheckConstraint("unit_price >= 0.01", name="ck_order_items_unit_price_positive"),
        CheckConstraint("subtotal >= 0.01", name="ck_order_items_subtotal_positive"),
    )


class Kot(Base):
    __tablename__ = "kot"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    printed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(255))
    crm_note: Mapped[str | None] = mapped_column(String(2000))
    crm_note_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    crm_note_updated_by: Mapped[str | None] = mapped_column(String(100))
    khata_balance: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    total_visits: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_spent: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    user: Mapped[User | None] = relationship()

    @validates("email")
    def normalize_email(self, _: str, value: str | None) -> str | None:
        return value.strip().lower() if value else value

    __table_args__ = (
        UniqueConstraint("phone", name="uq_customers_phone"),
        UniqueConstraint("user_id", name="uq_customers_user"),
    )


class KhataTransaction(Base):
    __tablename__ = "khata_transactions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("customers.id"), nullable=False, index=True)
    type: Mapped[KhataTransactionType] = mapped_column(Enum(KhataTransactionType, name="khata_transaction_type"))
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500))
    staff_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    __table_args__ = (CheckConstraint("amount >= 0.01", name="ck_khata_transactions_amount_positive"),)


class Inventory(Base):
    __tablename__ = "inventory"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    unit: Mapped[str] = mapped_column(String(30), nullable=False)
    current_stock: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    min_threshold: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    cost_per_unit: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )



class Expense(Base):
    __tablename__ = "expenses"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    category: Mapped[ExpenseCategory] = mapped_column(
        Enum(ExpenseCategory, name="expense_category"),
        nullable=False,
        index=True,
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500))
    vendor_name: Mapped[str | None] = mapped_column(String(100))
    payment_method: Mapped[str | None] = mapped_column(String(30))
    attachment_url: Mapped[str | None] = mapped_column(String(500))
    expense_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc, index=True)
    created_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )

    __table_args__ = (
        CheckConstraint("amount >= 0.01", name="ck_expenses_amount_positive"),
        Index("ix_expenses_cafe_date", "cafe_id", "expense_date"),
    )


class MenuItemInventory(Base):
    __tablename__ = "menu_item_inventory"

    menu_item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("menu_items.id", ondelete="CASCADE"), primary_key=True
    )
    inventory_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("inventory.id", ondelete="CASCADE"), primary_key=True)
    quantity_used: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)

    __table_args__ = (CheckConstraint("quantity_used > 0", name="ck_menu_item_inventory_quantity_positive"),)


def default_customer_theme() -> dict:
    return {
        "preset": "classic",
        "font": "fraunces-satoshi",
        "layout": "hero-grid",
        "primary": "#92400E",
        "accent": "#F59E0B",
        "background": "#FFFBF3",
        "surface": "#FFFFFF",
        "text": "#1C1208",
        "radius": "rounded",
        "density": "comfortable",
    }


class CafeSettings(Base):
    __tablename__ = "cafe_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, unique=True, index=True)
    cafe: Mapped["Cafe"] = relationship(back_populates="settings")
    cafe_name: Mapped[str] = mapped_column(String(100), nullable=False)
    cafe_name_ne: Mapped[str | None] = mapped_column(String(100))
    description: Mapped[str | None] = mapped_column(String(500))
    address: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(10))
    email: Mapped[str | None] = mapped_column(String(255))
    pan_number: Mapped[str | None] = mapped_column(Text)
    vat_percentage: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("13.00"))
    currency: Mapped[str] = mapped_column(String(3), nullable=False, default="NPR")
    receipt_footer_en: Mapped[str | None] = mapped_column(String(500))
    receipt_footer_ne: Mapped[str | None] = mapped_column(String(500))
    logo_url: Mapped[str | None] = mapped_column(String(500))
    image_url: Mapped[str | None] = mapped_column(String(500))
    image_public_id: Mapped[str | None] = mapped_column(String(255))
    customer_theme: Mapped[dict] = mapped_column(JSONB, nullable=False, default=default_customer_theme)
    timezone: Mapped[str] = mapped_column(String(50), nullable=False, default="Asia/Kathmandu")
    esewa_id: Mapped[str | None] = mapped_column(Text)
    khalti_public_key: Mapped[str | None] = mapped_column(Text)

    __table_args__ = (CheckConstraint("vat_percentage >= 0 AND vat_percentage <= 100", name="ck_cafe_settings_vat_range"),)
    enabled_locales: Mapped[list] = mapped_column(JSONB, nullable=False, server_default='["en","ne"]')


class MenuTranslation(Base):
    __tablename__ = "menu_translations"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    entity_type: Mapped[str] = mapped_column(String(20), nullable=False)  # 'menu_item' | 'category'
    entity_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False, index=True)
    locale: Mapped[str] = mapped_column(String(10), nullable=False, index=True)  # 'ja', 'zh', 'ko', etc.
    field: Mapped[str] = mapped_column(String(20), nullable=False)  # 'name' | 'description'
    value: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str] = mapped_column(String(20), nullable=False, server_default="google_translate")
    source_hash: Mapped[str | None] = mapped_column(String(64))  # SHA-256 of English source text
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc)

    __table_args__ = (
        UniqueConstraint("entity_type", "entity_id", "locale", "field", name="uq_menu_translations_entity_locale_field"),
    )


class TranslationLog(Base):
    """Audit record for every successful Google Translate API call.

    Used by the translation service to enforce the monthly free-tier character
    cap (TRANSLATION_CHAR_LIMIT_PER_MONTH) across all worker processes.
    The Redis counter is the primary guard; this table provides a durable audit
    trail and lets you query monthly spend by locale.
    """

    __tablename__ = "translation_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc, index=True)
    locale: Mapped[str] = mapped_column(String(10), nullable=False)
    char_count: Mapped[int] = mapped_column(Integer, nullable=False)
    source: Mapped[str] = mapped_column(String(30), nullable=False, server_default="google_translate")


class Discount(Base):
    __tablename__ = "discounts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    type: Mapped[DiscountType] = mapped_column(Enum(DiscountType, name="discount_type"), nullable=False)
    value: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    min_order: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    max_uses: Mapped[int | None] = mapped_column(Integer)
    uses_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    valid_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    valid_to: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    customer_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)

    @validates("code")
    def normalize_code(self, _: str, value: str) -> str:
        return value.strip().upper()

    __table_args__ = (UniqueConstraint("cafe_id", "code", name="uq_discounts_cafe_code"),)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    actor_role: Mapped[str | None] = mapped_column(String(20))
    actor_ip: Mapped[str | None] = mapped_column(String(64))
    actor_user_agent: Mapped[str | None] = mapped_column(String(255))
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    resource_type: Mapped[str | None] = mapped_column(String(100))
    resource_id: Mapped[str | None] = mapped_column(String(100))
    old_value: Mapped[dict | None] = mapped_column(JSONB)
    new_value: Mapped[dict | None] = mapped_column(JSONB)
    status: Mapped[AuditStatus] = mapped_column(Enum(AuditStatus, name="audit_status"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    __table_args__ = (Index("ix_audit_logs_created_action", "created_at", "action"),)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), index=True)
    recipient_role: Mapped[NotificationRecipientRole | None] = mapped_column(Enum(NotificationRecipientRole, name="notification_recipient_role"), index=True)
    recipient_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    guest_session_id: Mapped[str | None] = mapped_column(String(128), index=True)
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    message: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[NotificationStatus] = mapped_column(
        Enum(NotificationStatus, name="notification_status"),
        nullable=False,
        default=NotificationStatus.pending,
        index=True,
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    escalated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    delivery_attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_delivery_attempt_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc, index=True)

    order: Mapped[Order | None] = relationship(back_populates="notifications")
    recipient_user: Mapped[User | None] = relationship()

    __table_args__ = (
        Index("ix_notifications_role_created", "recipient_role", "created_at"),
        Index("ix_notifications_user_created", "recipient_user_id", "created_at"),
        Index("ix_notifications_guest_created", "guest_session_id", "created_at"),
        Index("ix_notifications_status_role", "status", "recipient_role"),
    )


class LoyaltyRule(Base):
    __tablename__ = "loyalty_rules"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False, default="Platform loyalty")
    earn_rate: Mapped[Decimal] = mapped_column(Numeric(8, 4), nullable=False, default=Decimal("0.0100"))
    redeem_rate: Mapped[Decimal] = mapped_column(Numeric(8, 4), nullable=False, default=Decimal("1.0000"))
    minimum_points: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    max_discount_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("500.00"))
    max_discount_percent: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False, default=Decimal("20.00"))
    points_expire_days: Mapped[int | None] = mapped_column(Integer)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )

    __table_args__ = (
        CheckConstraint("earn_rate >= 0", name="ck_loyalty_rules_earn_rate_nonnegative"),
        CheckConstraint("redeem_rate >= 0", name="ck_loyalty_rules_redeem_rate_nonnegative"),
        CheckConstraint("minimum_points >= 0", name="ck_loyalty_rules_minimum_points_nonnegative"),
        CheckConstraint("max_discount_amount >= 0", name="ck_loyalty_rules_max_discount_amount_nonnegative"),
        CheckConstraint("max_discount_percent >= 0 AND max_discount_percent <= 100", name="ck_loyalty_rules_max_discount_percent_range"),
    )


class LoyaltyLedger(Base):
    __tablename__ = "loyalty_ledger"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("orders.id"), index=True)
    type: Mapped[LoyaltyLedgerType] = mapped_column(Enum(LoyaltyLedgerType, name="loyalty_ledger_type"), nullable=False)
    points: Mapped[int] = mapped_column(Integer, nullable=False)
    amount_npr: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0.00"))
    description: Mapped[str | None] = mapped_column(String(255))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    user: Mapped[User] = relationship(back_populates="loyalty_ledger")
    order: Mapped[Order | None] = relationship(back_populates="loyalty_ledger")

    __table_args__ = (
        CheckConstraint("points <> 0", name="ck_loyalty_ledger_points_nonzero"),
        CheckConstraint("amount_npr >= 0", name="ck_loyalty_ledger_amount_nonnegative"),
        Index("ix_loyalty_ledger_user_created", "user_id", "created_at"),
    )


class RewardRedemption(Base):
    __tablename__ = "reward_redemptions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    order_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    rule_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("loyalty_rules.id"))
    points_used: Mapped[int] = mapped_column(Integer, nullable=False)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[RewardRedemptionStatus] = mapped_column(
        Enum(RewardRedemptionStatus, name="reward_redemption_status"), nullable=False, default=RewardRedemptionStatus.pending
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )

    order: Mapped[Order] = relationship(back_populates="reward_redemptions")

    __table_args__ = (
        CheckConstraint("points_used > 0", name="ck_reward_redemptions_points_positive"),
        CheckConstraint("discount_amount >= 0", name="ck_reward_redemptions_discount_nonnegative"),
    )


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cafe_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cafes.id"), nullable=False, index=True)
    customer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    order_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("orders.id"), index=True)
    menu_item_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("menu_items.id"), index=True)
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(String(1000), nullable=False)
    status: Mapped[ReviewStatus] = mapped_column(Enum(ReviewStatus, name="review_status"), nullable=False, default=ReviewStatus.published)
    owner_reply: Mapped[str | None] = mapped_column(String(1000))
    replied_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    replied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc
    )

    customer_user: Mapped[User] = relationship(foreign_keys=[customer_user_id], back_populates="reviews")
    replied_by: Mapped[User | None] = relationship(foreign_keys=[replied_by_id])
    order: Mapped[Order | None] = relationship()
    menu_item: Mapped[MenuItem | None] = relationship()

    __table_args__ = (
        CheckConstraint("rating >= 1 AND rating <= 5", name="ck_reviews_rating_range"),
        Index("ix_reviews_status_created", "status", "created_at"),
    )


class OtpCode(Base):
    __tablename__ = "otp_codes"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    code: Mapped[str] = mapped_column(String(6), nullable=False)
    purpose: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g. "email_verify", "password_reset"
    used: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    __table_args__ = (Index("ix_otp_codes_email_purpose", "email", "purpose"),)


class QrScanEvent(Base):
    """One record per QR scan — used for analytics and streak triggering."""
    __tablename__ = "qr_scan_events"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    table_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("tables.id"), index=True)
    session_id: Mapped[str | None] = mapped_column(String(128))
    qr_token: Mapped[str | None] = mapped_column(String(32))
    scanned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc, index=True)

    table: Mapped["Table | None"] = relationship()
    customer_user: Mapped[User | None] = relationship()

    __table_args__ = (Index("ix_qr_scan_events_customer_scanned", "customer_user_id", "scanned_at"),)


class CustomerStreak(Base):
    """Daily check-in streak per customer (one row per customer)."""
    __tablename__ = "customer_streaks"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False, unique=True, index=True)
    current_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_scan_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    longest_streak: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_check_ins: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc, onupdate=now_utc)

    customer_user: Mapped[User] = relationship()


class StreakMilestone(Base):
    """Admin-configurable streak milestone rewards (e.g. day 3 → 10 pts)."""
    __tablename__ = "streak_milestones"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    points_reward: Mapped[int] = mapped_column(Integer, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    reset_after: Mapped[int] = mapped_column(Integer, nullable=False, default=7)  # streak resets after this day
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=now_utc)

    __table_args__ = (UniqueConstraint("day_number", name="uq_streak_milestones_day"),)





