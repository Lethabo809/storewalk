# Technical Plan

## Stack
| Part | Technology |
|---|---|
| Virtual supermarket | Three.js |
| Frontend | React / Next.js |
| Backend | Python FastAPI |
| Database | PostgreSQL |
| Real-time updates | WebSockets |
| Hosting | Cloud (TBD) |
| Payments | Later phase |

Final choices depend on prototyping and phone performance testing.

## Database tables
- departments
- aisles
- shelves (position in the store)
- products (name, price, weight, image, description)
- stock (quantity per product)
- orders
- order_items
- admins

## Stock rules
- Each product has a stock quantity.
- A purchase lowers stock, and the shelf shows fewer items.
- At zero, the shelf shows empty.
- An admin restock raises stock, and the shelf refills.
- Stock is checked again at checkout so two customers cannot buy the last item.

## Phone performance
- Simple product cards or flat images on shelves first, not full 3D models.
- Measure load time and frame rate in Phase 6.
