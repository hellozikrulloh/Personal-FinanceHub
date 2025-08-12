import random
from datetime import datetime, timedelta
from app.database.database import SessionLocal
from app.models.user import User
from app.models.category import Category
from app.models.transaction import Transaction, TransactionType

def seed():
    db = SessionLocal()
    user = db.query(User).first()
    if not user:
        print("Bazada foydalanuvchi topilmadi!")
        return

    print(f"Foydalanuvchi topildi: {user.email}")

    # Clear existing data for this user
    db.query(Transaction).filter(Transaction.user_id == user.id).delete()
    db.query(Category).filter(Category.user_id == user.id).delete()
    db.commit()

    # Create Categories
    income_categories_data = [
        {"name": "Maosh", "color": "#10b981", "icon": "briefcase"},
        {"name": "Biznes", "color": "#3b82f6", "icon": "trending-up"},
        {"name": "Boshqa kirimlar", "color": "#8b5cf6", "icon": "dollar-sign"},
    ]
    expense_categories_data = [
        {"name": "Oziq-ovqat", "color": "#ef4444", "icon": "shopping-cart"},
        {"name": "Transport", "color": "#f59e0b", "icon": "truck"},
        {"name": "Kommunal to'lovlar", "color": "#0ea5e9", "icon": "home"},
        {"name": "Ko'ngilochar", "color": "#ec4899", "icon": "film"},
        {"name": "Kiyim-kechak", "color": "#8b5cf6", "icon": "shopping-bag"},
        {"name": "Sog'liqni saqlash", "color": "#14b8a6", "icon": "heart"},
    ]

    categories = {}
    
    for cdata in income_categories_data:
        cat = Category(
            name=cdata["name"],
            type=TransactionType.INCOME,
            color=cdata["color"],
            icon=cdata["icon"],
            user_id=user.id
        )
        db.add(cat)
        db.commit()
        db.refresh(cat)
        categories[cdata["name"]] = cat

    for cdata in expense_categories_data:
        cat = Category(
            name=cdata["name"],
            type=TransactionType.EXPENSE,
            color=cdata["color"],
            icon=cdata["icon"],
            user_id=user.id
        )
        db.add(cat)
        db.commit()
        db.refresh(cat)
        categories[cdata["name"]] = cat

    print("Kategoriyalar yaratildi.")

    # Generate Transactions
    # Span: 90 days ago to today
    now = datetime.utcnow()
    transactions = []

    for i in range(90):
        current_date = now - timedelta(days=90 - i)
        
        # Monthly salary (e.g. 5th of every month)
        if current_date.day == 5:
            transactions.append(
                Transaction(
                    amount=15000.0,
                    type=TransactionType.INCOME,
                    description="Oylik maosh",
                    date=current_date,
                    user_id=user.id,
                    category_id=categories["Maosh"].id
                )
            )

        # Random expenses
        num_expenses = random.randint(1, 3)
        for _ in range(num_expenses):
            cat_name = random.choice([c["name"] for c in expense_categories_data])
            cat = categories[cat_name]
            
            # Amount based on category
            if cat_name == "Oziq-ovqat":
                amount = random.uniform(50, 300)
            elif cat_name == "Transport":
                amount = random.uniform(20, 100)
            elif cat_name == "Kommunal to'lovlar":
                # mostly happens once a month, let's randomly limit
                if random.random() > 0.9:
                    amount = random.uniform(150, 400)
                else:
                    continue
            else:
                amount = random.uniform(30, 200)

            transactions.append(
                Transaction(
                    amount=round(amount, 2),
                    type=TransactionType.EXPENSE,
                    description=f"{cat_name} xarajati",
                    date=current_date - timedelta(hours=random.randint(0, 12)),
                    user_id=user.id,
                    category_id=cat.id
                )
            )
            
    db.bulk_save_objects(transactions)
    db.commit()
    print(f"{len(transactions)} ta misol tranzaksiyalar qo'shildi!")
    db.close()

if __name__ == "__main__":
    seed()
