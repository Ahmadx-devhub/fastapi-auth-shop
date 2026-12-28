# Simple E-commerce API (FastAPI + SQL)

## Before running the app

Set a unique signing key in the environment of every API worker. Use the same value across workers for one deployment. For a temporary local session run this in Bash before starting the server.

```bash
export SECRET_KEY="$(python -c 'import secrets; print(secrets.token_hex(32))')"
```

Keep the value outside Git. Changing it signs everyone out. Back up any existing local SQLite data outside the checkout before pulling updates.

A minimal FastAPI project demonstrating:
- **Login/authentication** with JWT (register, login, "who am I")
- A simple **e-commerce backend**: products and orders, stored in a SQL database (SQLite by default)

## Tech stack
- **FastAPI** — web framework
- **SQLAlchemy** — ORM / SQL layer (SQLite by default — swap the connection string for Postgres/MySQL in production)
- **JWT (python-jose)** — auth tokens
- **passlib + bcrypt** — password hashing

## Project structure
```
ecommerce_app/
├── requirements.txt
├── README.md
└── app/
    ├── main.py          # FastAPI app + router registration
    ├── database.py      # SQLAlchemy engine/session setup
    ├── models.py         # SQL tables: User, Product, Order, OrderItem
    ├── schemas.py        # Pydantic request/response models
    ├── auth.py           # password hashing, JWT creation/validation
    └── routers/
        ├── auth.py       # /auth/register, /auth/login, /auth/me
        ├── products.py   # /products (list/create/update/delete)
        └── orders.py     # /orders (checkout, list, detail)
```

## Setup

1. Create and activate a virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate      # on Windows: venv\Scripts\activate
   ```

2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Run the server:
   ```bash
   uvicorn app.main:app --reload
   ```

4. Open the app in your browser:
   - Landing page: http://127.0.0.1:8000/
   - Swagger UI: http://127.0.0.1:8000/docs
   - ReDoc: http://127.0.0.1:8000/redoc

The landing page includes a simple login/register form and a browser-based product/order UI.

A SQLite file `ecommerce.db` will be created automatically in the project folder the first time you run the app.

## Usage flow

1. **Register** a user:
   ```bash
   curl -X POST http://127.0.0.1:8000/auth/register \
     -H "Content-Type: application/json" \
     -d '{"username":"alice","email":"alice@example.com","password":"secret123"}'
   ```

2. **Log in** to get a JWT access token:
   ```bash
   curl -X POST http://127.0.0.1:8000/auth/login \
     -d "username=alice&password=secret123"
   ```
   Response: `{"access_token": "...", "token_type": "bearer"}`

3. **Create a product** (requires the token from step 2):
   ```bash
   curl -X POST http://127.0.0.1:8000/products/ \
     -H "Authorization: Bearer <TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"name":"Wireless Mouse","description":"A great mouse","price":19.99,"stock":50}'
   ```

4. **List products** (no login required):
   ```bash
   curl http://127.0.0.1:8000/products/
   ```

5. **Place an order** (checkout):
   ```bash
   curl -X POST http://127.0.0.1:8000/orders/ \
     -H "Authorization: Bearer <TOKEN>" \
     -H "Content-Type: application/json" \
     -d '{"items":[{"product_id":1,"quantity":2}]}'
   ```
   This deducts stock and records the order total.

6. **View your orders**:
   ```bash
   curl http://127.0.0.1:8000/orders/ -H "Authorization: Bearer <TOKEN>"
   ```

## Notes on going to production

- Set `SECRET_KEY` in the process environment. Never commit it.
- **Database**: swap the SQLite URL in `app/database.py` for Postgres/MySQL (e.g. `postgresql://user:pass@host/db`) and remove the SQLite-only `connect_args`.
- **Migrations**: this demo calls `Base.metadata.create_all()` on startup for simplicity. For production, use [Alembic](https://alembic.sqlalchemy.org/) migrations instead.
- **CORS**: if you'll call this API from a browser-based frontend on a different origin, add `fastapi.middleware.cors.CORSMiddleware`.
- **Permissions**: currently any logged-in user can create/edit/delete any product. In a real store you'd likely restrict that to admin/staff accounts.

Product search supports `GET /products/?q=tea&in_stock=true&offset=0&limit=20`.
