from datetime import datetime, timezone, timedelta
from app.database import Base, SessionLocal, engine
from app.models import Event, PromoCode, User
from app.security import hash_password

Base.metadata.create_all(bind=engine)


def seed_data():
    db = SessionLocal()
    try:
        if not db.query(User).filter(User.email == "admin@example.com").first():
            admin = User(
                name="System Admin",
                email="admin@example.com",
                password_hash=hash_password("Admin123!"),
                role="admin",
            )
            db.add(admin)

        sample_events = [
            Event(
                event_code="EVT-101",
                name="Coldplay: Music of the Spheres",
                venue="DY Patil Stadium, Mumbai",
                category="Concert",
                date_time=datetime.now(timezone.utc) + timedelta(days=14),
                ticket_price=2500.0,
                seats_available=120,
            ),
            Event(
                event_code="EVT-102",
                name="India AI & Systems Summit 2026",
                venue="BIEC, Bengaluru",
                category="Tech",
                date_time=datetime.now(timezone.utc) + timedelta(days=21),
                ticket_price=999.0,
                seats_available=80,
            ),
            Event(
                event_code="EVT-103",
                name="Stand-up Comedy Night Live",
                venue="Siri Fort Auditorium, Delhi",
                category="Comedy",
                date_time=datetime.now(timezone.utc) + timedelta(days=7),
                ticket_price=599.0,
                seats_available=45,
            ),
        ]

        for ev in sample_events:
            if not db.query(Event).filter(Event.event_code == ev.event_code).first():
                db.add(ev)

        # The UI advertises WELCOME20, so make sure it exists after seeding.
        if not db.query(PromoCode).filter(PromoCode.code == "WELCOME20").first():
            db.add(PromoCode(code="WELCOME20", discount_pct=20.0, max_uses=100))

        db.commit()
        print(
            "Seeded admin user (admin@example.com / Admin123!), sample events "
            "and promo code WELCOME20."
        )
    finally:
        db.close()


if __name__ == "__main__":
    seed_data()
