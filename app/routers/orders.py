from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas, auth
from ..database import get_db

router = APIRouter(prefix="/orders", tags=["orders"])


@router.post("/", response_model=schemas.OrderOut, status_code=201)
def create_order(
    order_in: schemas.OrderCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    if not order_in.items:
        raise HTTPException(status_code=400, detail="Order must contain at least one item")

    order = models.Order(user_id=current_user.id, total=0.0)
    db.add(order)
    db.flush()  # get order.id before commit

    total = 0.0
    for item in order_in.items:
        product = db.query(models.Product).filter(models.Product.id == item.product_id).first()
        if not product:
            db.rollback()
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")
        reserved = db.query(models.Product).filter(
            models.Product.id == item.product_id, models.Product.stock >= item.quantity,
        ).update({models.Product.stock: models.Product.stock - item.quantity},
                 synchronize_session=False)
        if reserved != 1:
            db.rollback()
            raise HTTPException(
                status_code=400,
                detail=f"Not enough stock for product '{product.name}'",
            )

        line_total = product.price * item.quantity
        total += line_total

        order_item = models.OrderItem(
            order_id=order.id,
            product_id=product.id,
            quantity=item.quantity,
            price_at_purchase=product.price,
        )
        db.add(order_item)

    order.total = total
    db.commit()
    db.refresh(order)
    return order


@router.get("/", response_model=List[schemas.OrderOut])
def list_my_orders(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    return db.query(models.Order).filter(models.Order.user_id == current_user.id).all()


@router.get("/{order_id}", response_model=schemas.OrderOut)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    order = (
        db.query(models.Order)
        .filter(models.Order.id == order_id, models.Order.user_id == current_user.id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order
