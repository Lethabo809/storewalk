import asyncio
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

TROLLEY_TTL = 600

PRODUCTS = [
    {"id": "p1", "name": "Tomatoes", "price_cents": 2499, "weight": "500 g", "stock": 8},
    {"id": "p2", "name": "Bananas", "price_cents": 2299, "weight": "1 kg", "stock": 8},
    {"id": "p3", "name": "Green apples", "price_cents": 3499, "weight": "1 kg", "stock": 8},
    {"id": "p4", "name": "Carrots", "price_cents": 1999, "weight": "1 kg", "stock": 8},
    {"id": "p5", "name": "Spinach bunch", "price_cents": 1499, "weight": "250 g", "stock": 8},
    {"id": "p6", "name": "Onions", "price_cents": 2199, "weight": "1 kg", "stock": 8},
]

INITIAL_STOCK = {p["id"]: p["stock"] for p in PRODUCTS}
BY_ID = {p["id"]: p for p in PRODUCTS}
TROLLEYS: dict[str, dict] = {}
ORDERS: list[dict] = []
SOCKETS: set[WebSocket] = set()


class TrolleyChange(BaseModel):
    client_id: str
    product_id: str
    qty: int = Field(1, ge=1, le=99)


class OrderRequest(BaseModel):
    client_id: str


def shelf() -> dict[str, int]:
    return {p["id"]: p["stock"] for p in PRODUCTS}


def get_trolley(client_id: str) -> dict:
    trolley = TROLLEYS.get(client_id)
    if trolley is None:
        trolley = {"items": {}, "touched": time.time()}
        TROLLEYS[client_id] = trolley
    return trolley


async def broadcast(message: dict) -> None:
    dead = []
    for ws in list(SOCKETS):
        try:
            await ws.send_json(message)
        except Exception:
            dead.append(ws)
    for ws in dead:
        SOCKETS.discard(ws)


async def broadcast_stock() -> None:
    await broadcast({"type": "stock", "stock": shelf()})


async def expire_loop() -> None:
    while True:
        await asyncio.sleep(15)
        now = time.time()
        stale = [cid for cid, t in TROLLEYS.items() if now - t["touched"] > TROLLEY_TTL]
        released = []
        for cid in stale:
            items = TROLLEYS[cid]["items"]
            if items:
                for pid, qty in items.items():
                    BY_ID[pid]["stock"] += qty
                released.append(cid)
            del TROLLEYS[cid]
        if released:
            await broadcast({"type": "expired", "client_ids": released})
            await broadcast_stock()


@asynccontextmanager
async def lifespan(app: FastAPI):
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
    return PRODUCTS


@app.get("/api/trolley/{client_id}")
async def read_trolley(client_id: str):
    trolley = get_trolley(client_id)
    trolley["touched"] = time.time()
    return {"trolley": trolley["items"]}


@app.post("/api/trolley/add")
async def add_to_trolley(body: TrolleyChange):
    product = BY_ID.get(body.product_id)
    if product is None:
        raise HTTPException(404, "Unknown product")
    if product["stock"] <= 0:
        raise HTTPException(409, "Someone just took the last one")
    if product["stock"] < body.qty:
        raise HTTPException(409, f"Only {product['stock']} left on the shelf")
    trolley = get_trolley(body.client_id)
    product["stock"] -= body.qty
    trolley["items"][body.product_id] = trolley["items"].get(body.product_id, 0) + body.qty
    trolley["touched"] = time.time()
    await broadcast_stock()
    return {"trolley": trolley["items"], "stock": shelf()}


@app.post("/api/trolley/remove")
async def remove_from_trolley(body: TrolleyChange):
    product = BY_ID.get(body.product_id)
    if product is None:
        raise HTTPException(404, "Unknown product")
    trolley = get_trolley(body.client_id)
    have = trolley["items"].get(body.product_id, 0)
    if have < body.qty:
        raise HTTPException(409, "Not enough of that in your trolley")
    if have == body.qty:
        del trolley["items"][body.product_id]
    else:
        trolley["items"][body.product_id] = have - body.qty
    product["stock"] += body.qty
    trolley["touched"] = time.time()
    await broadcast_stock()
    return {"trolley": trolley["items"], "stock": shelf()}


@app.post("/api/orders")
async def place_order(body: OrderRequest):
    trolley = TROLLEYS.get(body.client_id)
    if trolley is None or not trolley["items"]:
        raise HTTPException(400, "Your trolley is empty")
    lines = []
    for pid, qty in trolley["items"].items():
        product = BY_ID[pid]
        lines.append({
            "product_id": pid,
            "name": product["name"],
            "qty": qty,
            "price_cents": product["price_cents"],
        })
    order = {
        "id": f"o{len(ORDERS) + 1}",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "status": "placed",
        "lines": lines,
        "item_count": sum(l["qty"] for l in lines),
        "total_cents": sum(l["qty"] * l["price_cents"] for l in lines),
    }
    ORDERS.append(order)
    del TROLLEYS[body.client_id]
    return order


@app.get("/api/orders")
def list_orders():
    return ORDERS


@app.post("/api/products/{product_id}/restock")
async def restock(product_id: str):
    product = BY_ID.get(product_id)
    if product is None:
        raise HTTPException(404, "Unknown product")
    product["stock"] = INITIAL_STOCK[product_id]
    await broadcast_stock()
    return {"stock": shelf()}


@app.websocket("/ws")
async def ws_endpoint(ws: WebSocket):
    await ws.accept()
    SOCKETS.add(ws)
    await ws.send_json({"type": "stock", "stock": shelf()})
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        SOCKETS.discard(ws)
