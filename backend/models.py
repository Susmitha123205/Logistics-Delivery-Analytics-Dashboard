"""SQLAlchemy ORM models matching backend/schema.sql."""

from datetime import datetime
from sqlalchemy import Column, BigInteger, String, Integer, Date, Numeric, DateTime, ForeignKey
from .database import Base


class UploadBatch(Base):
    __tablename__ = "upload_batches"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    filename = Column(String(255), nullable=False)
    total_rows = Column(Integer, nullable=False)
    valid_rows = Column(Integer, nullable=False)
    duplicate_rows = Column(Integer, nullable=False, default=0)
    missing_cells = Column(Integer, nullable=False, default=0)
    invalid_type_cells = Column(Integer, nullable=False, default=0)
    uploaded_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class Shipment(Base):
    __tablename__ = "shipments"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    batch_id = Column(BigInteger, ForeignKey("upload_batches.id", ondelete="SET NULL"), nullable=True)
    order_id = Column(String(100), index=True, nullable=True)
    order_date = Column(Date, index=True, nullable=True)
    delivery_date = Column(Date, nullable=True)
    expected_delivery_date = Column(Date, nullable=True)
    actual_delivery_date = Column(Date, nullable=True)
    customer_city = Column(String(120), index=True, nullable=True)
    warehouse = Column(String(120), nullable=True)
    delivery_partner = Column(String(120), index=True, nullable=True)
    shipping_cost = Column(Numeric(12, 2), nullable=True)
    delivery_status = Column(String(60), index=True, nullable=True)
    distance_km = Column(Numeric(10, 2), nullable=True)
    payment_mode = Column(String(60), nullable=True)
