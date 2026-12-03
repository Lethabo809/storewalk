import asyncio
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    create_engine,
    delete,
    inspect,
    text,
    select,
    update,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+psycopg://storewalk:storewalk@localhost:5432/storewalk",
)
TROLLEY_TTL = 600

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


def now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (CheckConstraint("stock >= 0", name="stock_not_negative"),)
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    price_cents: Mapped[int] = mapped_column(Integer)
    weight: Mapped[str] = mapped_column(String)
    stock: Mapped[int] = mapped_column(Integer)
    initial_stock: Mapped[int] = mapped_column(Integer)


class Trolley(Base):
    __tablename__ = "trolleys"
    client_id: Mapped[str] = mapped_column(String, primary_key=True)
    touched_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class TrolleyItem(Base):
    __tablename__ = "trolley_items"
    client_id: Mapped[str] = mapped_column(
        ForeignKey("trolleys.client_id", ondelete="CASCADE"), primary_key=True
    )
    product_id: Mapped[str] = mapped_column(ForeignKey("products.id"), primary_key=True)
    qty: Mapped[int] = mapped_column(Integer)


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    status: Mapped[str] = mapped_column(String, default="placed")
    item_count: Mapped[int] = mapped_column(Integer)
    total_cents: Mapped[int] = mapped_column(Integer)
    customer_name: Mapped[str] = mapped_column(String, default="")
    phone: Mapped[str] = mapped_column(String, default="")
    address: Mapped[str] = mapped_column(String, default="")
    lines: Mapped[list["OrderLine"]] = relationship(
        back_populates="order", order_by="OrderLine.id"
    )


class OrderLine(Base):
    __tablename__ = "order_lines"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"))
    product_id: Mapped[str] = mapped_column(String)
    name: Mapped[str] = mapped_column(String)
    qty: Mapped[int] = mapped_column(Integer)
    price_cents: Mapped[int] = mapped_column(Integer)
    order: Mapped["Order"] = relationship(back_populates="lines")


SEED = [
    ("p1", "Tomatoes", 2499, "500 g"),
    ("p2", "Bananas", 2299, "1 kg"),
    ("p3", "Green apples", 3499, "1 kg"),
    ("p4", "Carrots", 1999, "1 kg"),
    ("p5", "Spinach bunch", 1499, "250 g"),
    ("p6", "Onions", 2199, "1 kg"),
    ("m1", "Chicken pieces", 7999, "1 kg"),
    ("m2", "Boerewors", 5999, "500 g"),
    ("m3", "Oxtail", 18999, "1 kg"),
    ("m4", "Beef steak", 9999, "500 g"),
    ("m5", "Pork chops", 6499, "500 g"),
    ("m6", "Hake fillets", 8999, "600 g"),
    ("b1", "White bread", 1899, "700 g"),
    ("b2", "Brown bread", 1799, "700 g"),
    ("b3", "Bread rolls", 2499, "6 pack"),
    ("b4", "Muffins", 3999, "4 pack"),
    ("b5", "Croissants", 4999, "4 pack"),
    ("b6", "Scones", 3499, "6 pack"),
    ("d1", "Full cream milk", 3499, "2 L"),
    ("d2", "Amasi", 3999, "2 L"),
    ("d3", "Cheddar cheese", 8999, "800 g"),
    ("d4", "Yoghurt", 2999, "1 kg"),
    ("d5", "Butter", 5999, "500 g"),
    ("d6", "Eggs", 5499, "18 pack"),
    ("f1", "Frozen chips", 4499, "1 kg"),
    ("f2", "Frozen veg", 3499, "1 kg"),
    ("f3", "Fish fingers", 5999, "400 g"),
    ("f4", "Ice cream", 6999, "2 L"),
    ("f5", "Frozen pizza", 7499, "500 g"),
    ("f6", "Chicken nuggets", 6499, "400 g"),
    ("g1", "Maize meal", 5999, "5 kg"),
    ("g2", "Rice", 4499, "2 kg"),
    ("g3", "Pasta", 1699, "500 g"),
    ("g4", "Cooking oil", 6999, "2 L"),
    ("g5", "Sugar", 5499, "2.5 kg"),
    ("g6", "Baked beans", 1599, "410 g"),
]


def init_db() -> None:
    Base.metadata.create_all(engine)
    # create_all does not add columns to a table that already exists
    have = {c["name"] for c in inspect(engine).get_columns("orders")}
    with engine.begin() as conn:
        conn.execute(text("UPDATE orders SET status = 'packing' WHERE status = 'picking'"))
        for column in ("customer_name", "phone", "address"):
            if column not in have:
                conn.execute(text(f"ALTER TABLE orders ADD COLUMN {column} VARCHAR NOT NULL DEFAULT ''"))
    with SessionLocal() as db:
        for pid, name, price, weight in SEED:
            if db.get(Product, pid) is not None:
                continue
            db.add(
                Product(
                    id=pid,
                    name=name,
                    price_cents=price,
                    weight=weight,
                    stock=8,
                    initial_stock=8,
                )
            )
        db.commit()


class TrolleyChange(BaseModel):
    client_id: str
    product_id: str
    qty: int = Field(1, ge=1, le=99)


class OrderRequest(BaseModel):
    model_config = {"str_strip_whitespace": True}
    client_id: str
    customer_name: str = Field(min_length=2, max_length=80)
    phone: str = Field(pattern=r"^\+?[0-9 ]{9,15}$")
    address: str = Field(min_length=5, max_length=200)


SOCKETS: set[WebSocket] = set()


def shelf(db) -> dict[str, int]:
    return {p.id: p.stock for p in db.scalars(select(Product))}


def current_stock() -> dict[str, int]:
    with SessionLocal() as db:
        return shelf(db)


def trolley_items(db, client_id: str) -> dict[str, int]:
    rows = db.execute(
        select(TrolleyItem.product_id, TrolleyItem.qty).where(TrolleyItem.client_id == client_id)
    ).all()
    return {pid: qty for pid, qty in rows}


def touch_trolley(db, client_id: str) -> None:
    trolley = db.get(Trolley, client_id)
    if trolley is None:
        db.add(Trolley(client_id=client_id, touched_at=now()))
        db.flush()
    else:
        trolley.touched_at = now()


def order_dict(order: Order) -> dict:
    return {
        "id": f"o{order.id}",
        "created_at": order.created_at.isoformat(),
        "status": order.status,
        "item_count": order.item_count,
        "total_cents": order.total_cents,
        "customer_name": order.customer_name,
        "phone": order.phone,
        "address": order.address,
        "lines": [
            {
                "product_id": line.product_id,
                "name": line.name,
                "qty": line.qty,
                "price_cents": line.price_cents,
            }
            for line in order.lines
        ],
    }


def release_expired() -> list[str]:
    cutoff = now() - timedelta(seconds=TROLLEY_TTL)
    released: list[str] = []
    with SessionLocal() as db:
        stale = db.scalars(select(Trolley.client_id).where(Trolley.touched_at < cutoff)).all()
        for cid in stale:
            items = db.execute(
                select(TrolleyItem.product_id, TrolleyItem.qty).where(TrolleyItem.client_id == cid)
            ).all()
            for pid, qty in items:
                db.execute(
                    update(Product).where(Product.id == pid).values(stock=Product.stock + qty)
                )
            if items:
                released.append(cid)
            db.execute(delete(Trolley).where(Trolley.client_id == cid))
        db.commit()
    return released


async def broadcast(message: dict) -> None:
    dead = []
    for ws in list(SOCKETS):
        try:
            await ws.send_json(message)
        except Exception:
            dead.append(ws)
    for ws in dead:
        SOCKETS.discard(ws)


async def broadcast_stock(stock: dict[str, int] | None = None) -> None:
    await broadcast({"type": "stock", "stock": stock if stock is not None else current_stock()})


async def expire_loop() -> None:
    while True:
        await asyncio.sleep(15)
        released = release_expired()
        if released:
            await broadcast({"type": "expired", "client_ids": released})
            await broadcast_stock()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    task = asyncio.create_task(expire_loop())
    yield
    task.cancel()


app = FastAPI(title="StoreWalk API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/products")
def list_products():
    with SessionLocal() as db:
        return [
            {
                "id": p.id,
                "name": p.name,
                "price_cents": p.price_cents,
                "weight": p.weight,
                "stock": p.stock,
            }
            for p in db.scalars(select(Product).order_by(Product.id))
        ]


@app.get("/api/trolley/{client_id}")
def read_trolley(client_id: str):
    with SessionLocal() as db:
        if db.get(Trolley, client_id) is not None:
            touch_trolley(db, client_id)
            db.commit()
        return {"trolley": trolley_items(db, client_id)}


@app.post("/api/trolley/add")
async def add_to_trolley(body: TrolleyChange):
    with SessionLocal() as db:
        if db.scalar(select(Product.id).where(Product.id == body.product_id)) is None:
            raise HTTPException(404, "Unknown product")
        result = db.execute(
            update(Product)
            .where(Product.id == body.product_id, Product.stock >= body.qty)
            .values(stock=Product.stock - body.qty)
        )
        if result.rowcount == 0:
            db.rollback()
            left = db.scalar(select(Product.stock).where(Product.id == body.product_id)) or 0
            if left <= 0:
                raise HTTPException(409, "Someone just took the last one")
            raise HTTPException(409, f"Only {left} left on the shelf")
        touch_trolley(db, body.client_id)
        item = db.get(TrolleyItem, (body.client_id, body.product_id))
        if item is None:
            db.add(TrolleyItem(client_id=body.client_id, product_id=body.product_id, qty=body.qty))
        else:
            item.qty += body.qty
        db.commit()
        data = {"trolley": trolley_items(db, body.client_id), "stock": shelf(db)}
    await broadcast_stock(data["stock"])
    return data


@app.post("/api/trolley/remove")
async def remove_from_trolley(body: TrolleyChange):
    with SessionLocal() as db:
        item = db.get(TrolleyItem, (body.client_id, body.product_id))
        if item is None or item.qty < body.qty:
            raise HTTPException(409, "Not enough of that in your trolley")
        if item.qty == body.qty:
            db.delete(item)
        else:
            item.qty -= body.qty
        db.execute(
            update(Product)
            .where(Product.id == body.product_id)
            .values(stock=Product.stock + body.qty)
        )
        touch_trolley(db, body.client_id)
        db.commit()
        data = {"trolley": trolley_items(db, body.client_id), "stock": shelf(db)}
    await broadcast_stock(data["stock"])
    return data


@app.post("/api/orders")
async def place_order(body: OrderRequest):
    with SessionLocal() as db:
        rows = db.execute(
            select(TrolleyItem, Product)
            .join(Product, Product.id == TrolleyItem.product_id)
            .where(TrolleyItem.client_id == body.client_id)
        ).all()
        if not rows:
            raise HTTPException(400, "Your trolley is empty")
        order = Order(
            status="placed",
            customer_name=body.customer_name,
            phone=body.phone,
            address=body.address,
            created_at=now(),
            item_count=sum(item.qty for item, _ in rows),
            total_cents=sum(item.qty * product.price_cents for item, product in rows),
        )
        for item, product in rows:
            order.lines.append(
                OrderLine(
                    product_id=product.id,
                    name=product.name,
                    qty=item.qty,
                    price_cents=product.price_cents,
                )
            )
        db.add(order)
        db.execute(delete(Trolley).where(Trolley.client_id == body.client_id))
        db.commit()
        return order_dict(order)


@app.get("/api/orders")
def list_orders():
    with SessionLocal() as db:
        return [order_dict(o) for o in db.scalars(select(Order).order_by(Order.id))]


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    SOCKETS.add(ws)
    await ws.send_json({"type": "stock", "stock": current_stock()})
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        SOCKETS.discard(ws)


# ---------- Admin ----------

class PriceChange(BaseModel):
    price_cents: int = Field(ge=1, le=10_000_000)


class StockChange(BaseModel):
    delta: int = Field(ge=-999, le=999)


class StatusChange(BaseModel):
    status: Literal["placed", "packing", "packed", "finding_driver",
                    "driver_found", "collecting", "on_the_way", "delivered"]


def price_list(db) -> dict[str, int]:
    return {p.id: p.price_cents for p in db.scalars(select(Product))}


async def change_product(product_id: str, *conditions, **values) -> dict:
    with SessionLocal() as db:
        if db.get(Product, product_id) is None:
            raise HTTPException(404, "Unknown product")
        result = db.execute(
            update(Product).where(Product.id == product_id, *conditions).values(**values)
        )
        if result.rowcount == 0:
            db.rollback()
            raise HTTPException(409, "Not enough stock on the shelf")
        db.commit()
        stock, prices = shelf(db), price_list(db)
    await broadcast_stock(stock)
    await broadcast({"type": "prices", "prices": prices})
    return {"ok": True}


@app.patch("/api/admin/products/{product_id}/price")
async def set_price(product_id: str, body: PriceChange):
    return await change_product(product_id, price_cents=body.price_cents)


@app.post("/api/admin/products/{product_id}/stock")
async def adjust_stock(product_id: str, body: StockChange):
    return await change_product(
        product_id, Product.stock + body.delta >= 0, stock=Product.stock + body.delta
    )


@app.post("/api/admin/products/{product_id}/restock")
async def restock(product_id: str):
    return await change_product(product_id, stock=Product.initial_stock)


@app.patch("/api/admin/orders/{order_id}")
def set_status(order_id: int, body: StatusChange):
    with SessionLocal() as db:
        order = db.get(Order, order_id)
        if order is None:
            raise HTTPException(404, "Unknown order")
        order.status = body.status
        db.commit()
        return order_dict(order)


# Public tracking: returns the status only, no customer details
@app.get("/api/orders/{order_id}/status")
def order_status(order_id: int):
    with SessionLocal() as db:
        order = db.get(Order, order_id)
        if order is None:
            raise HTTPException(404, "Unknown order")
        return {"status": order.status}
