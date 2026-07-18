from fastapi import FastAPI
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from . import models
from .database import engine
from .routers import auth, products, orders

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Simple E-commerce API", version="1.0.0")
app.mount("/static", StaticFiles(directory="static", html=True), name="static")

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(orders.router)


@app.get("/", tags=["root"])
def root():
    return RedirectResponse(url="/static/")
