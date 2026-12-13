from datetime import datetime, timezone, timedelta
from app.database import Base, SessionLocal, engine
from app.models import Event, EventTier, PromoCode, User
from app.security import hash_password

Base.metadata.create_all(bind=engine)


def seed_data(db=None):
    owns_session = db is None
    if db is None:
        db = SessionLocal()
    try:
        demo_users = [
            ("System Admin", "admin@example.com", "Admin123!", "admin"),
            ("Demo Attendee", "demo@stagepass.dev", "DemoPass123!", "user"),
            ("Demo Organizer", "host@stagepass.dev", "HostPass123!", "organizer"),
        ]
        for u_name, u_email, u_pass, u_role in demo_users:
            if not db.query(User).filter(User.email == u_email).first():
                db.add(
                    User(
                        name=u_name,
                        email=u_email,
                        password_hash=hash_password(u_pass),
                        role=u_role,
                    )
                )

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
            Event(
                event_code="EVT-104",
                name="Diljit Dosanjh: Dil-Luminati Tour",
                venue="JLN Stadium, New Delhi",
                category="Concert",
                date_time=datetime.now(timezone.utc) + timedelta(days=10),
                ticket_price=3499.0,
                seats_available=200,
            ),
            Event(
                event_code="EVT-105",
                name="Cloud & Distributed Systems Conf",
                venue="HICC Novotel, Hyderabad",
                category="Conference",
                date_time=datetime.now(timezone.utc) + timedelta(days=18),
                ticket_price=1299.0,
                seats_available=95,
            ),
            Event(
                event_code="EVT-106",
                name="IPL Finale Fan Screening & Live",
                venue="M. Chinnaswamy Stadium, Bengaluru",
                category="Sports",
                date_time=datetime.now(timezone.utc) + timedelta(days=12),
                ticket_price=1499.0,
                seats_available=150,
            ),
            Event(
                event_code="EVT-107",
                name="Mughal-e-Azam: The Broadway Musical",
                venue="NCPA Jamshed Bhabha Theatre, Mumbai",
                category="Theatre",
                date_time=datetime.now(timezone.utc) + timedelta(days=25),
                ticket_price=1800.0,
                seats_available=60,
            ),
            Event(
                event_code="EVT-108",
                name="Zakir Khan: Tathastu Live",
                venue="Balgandharva Rangmandir, Pune",
                category="Comedy",
                date_time=datetime.now(timezone.utc) + timedelta(days=9),
                ticket_price=799.0,
                seats_available=12,
            ),
            Event(
                event_code="EVT-109",
                name="PyCon & FastAPI Builders Summit",
                venue="IIT Madras Research Park, Chennai",
                category="Tech",
                date_time=datetime.now(timezone.utc) + timedelta(days=30),
                ticket_price=699.0,
                seats_available=110,
            ),
            Event(
                event_code="EVT-110",
                name="Pro Kabaddi Championship Night",
                venue="Gachibowli Indoor Stadium, Hyderabad",
                category="Sports",
                date_time=datetime.now(timezone.utc) + timedelta(days=16),
                ticket_price=899.0,
                seats_available=75,
            ),
            Event(
                event_code="EVT-111",
                name="Interstellar: IMAX 70mm Special Screening",
                venue="PVR IMAX Forum, Bengaluru",
                category="Cinema",
                date_time=datetime.now(timezone.utc) + timedelta(days=5),
                ticket_price=499.0,
                seats_available=90,
            ),
            Event(
                event_code="EVT-112",
                name="Dune: Part Two Dolby Atmos Marathon",
                venue="Maison INOX Jio World, Mumbai",
                category="Cinema",
                date_time=datetime.now(timezone.utc) + timedelta(days=8),
                ticket_price=550.0,
                seats_available=70,
            ),
            Event(
                event_code="EVT-113",
                name="Skyline Rooftop 7-Course Tasting Experience",
                venue="Aer Rooftop & Dining, Mumbai",
                category="Dining",
                date_time=datetime.now(timezone.utc) + timedelta(days=6),
                ticket_price=2499.0,
                seats_available=36,
            ),
            Event(
                event_code="EVT-114",
                name="Artisanal Spice & Chef's Table Night",
                venue="Indian Accent Studio, Delhi NCR",
                category="Dining",
                date_time=datetime.now(timezone.utc) + timedelta(days=11),
                ticket_price=2999.0,
                seats_available=28,
            ),
            Event(
                event_code="EVT-115",
                name="Midnight Acoustic & Pour-Over Coffee Session",
                venue="Blue Tokai Roastery Studio, Bengaluru",
                category="Cafes",
                date_time=datetime.now(timezone.utc) + timedelta(days=4),
                ticket_price=399.0,
                seats_available=40,
            ),
            Event(
                event_code="EVT-116",
                name="Board Games & Espresso Social",
                venue="Third Wave Coffee Loft, Pune",
                category="Cafes",
                date_time=datetime.now(timezone.utc) + timedelta(days=13),
                ticket_price=349.0,
                seats_available=48,
            ),
        ]

        tier_templates = {
            "EVT-101": [("VIP Front-Row", 6500.0, 20), ("Gold Arena", 3999.0, 40), ("General", 2500.0, 60)],
            "EVT-106": [("Hospitality Box", 4999.0, 25), ("Pavilion Stand", 2499.0, 50), ("East Stand", 1499.0, 75)],
            "EVT-111": [("Recliner VIP", 1199.0, 20), ("Prime Circle", 749.0, 30), ("Classic", 499.0, 40)],
            "EVT-112": [("Recliner VIP", 1299.0, 15), ("Prime Circle", 799.0, 25), ("Classic", 550.0, 30)],
            "EVT-113": [("Private Cabana", 5499.0, 8), ("Window Table", 3499.0, 12), ("Standard Table", 2499.0, 16)],
            "EVT-114": [("Private Cabana", 5999.0, 6), ("Window Table", 3999.0, 10), ("Standard Table", 2999.0, 12)],
            "EVT-115": [("Lounge Sofa", 799.0, 10), ("Brew Bar", 549.0, 12), ("Cafe Table", 399.0, 18)],
            "EVT-116": [("Lounge Sofa", 699.0, 12), ("Brew Bar", 499.0, 16), ("Cafe Table", 349.0, 20)],
        }

        for ev in sample_events:
            existing = db.query(Event).filter(Event.event_code == ev.event_code).first()
            if not existing:
                db.add(ev)
                db.flush()
                existing = ev
            if not existing.tiers and ev.event_code in tier_templates:
                for t_name, t_price, t_seats in tier_templates[ev.event_code]:
                    db.add(
                        EventTier(
                            event_id=existing.id,
                            name=t_name,
                            price=t_price,
                            seats_total=t_seats,
                            seats_available=t_seats,
                        )
                    )

        # Ensure active promo codes exist after seeding.
        for promo_code, pct, max_uses in (
            ("WELCOME20", 20.0, 100),
            ("STAGE10", 10.0, 200),
            ("VIP20", 20.0, 100),
        ):
            if not db.query(PromoCode).filter(PromoCode.code == promo_code).first():
                db.add(PromoCode(code=promo_code, discount_pct=pct, max_uses=max_uses))

        db.commit()
        print(
            "Seeded demo users (admin@example.com, demo@stagepass.dev, host@stagepass.dev), "
            "sample events and promo codes."
        )
    finally:
        if owns_session:
            db.close()


if __name__ == "__main__":
    seed_data()
