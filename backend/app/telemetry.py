"""Thread-safe in-memory operational telemetry & audit feed for AdminDashboard."""

import threading
from collections import deque
from datetime import datetime, timezone


class TelemetryStore:
    def __init__(self, max_events: int = 25):
        self._lock = threading.Lock()
        self.idempotent_replays = 0
        self.checkins_completed = 0
        self.waitlist_promotions = 0
        self._events: deque[dict] = deque(maxlen=max_events)

    def record(self, action: str, detail: str, counter: str | None = None) -> None:
        with self._lock:
            if counter == "idempotent_replays":
                self.idempotent_replays += 1
            elif counter == "checkins_completed":
                self.checkins_completed += 1
            elif counter == "waitlist_promotions":
                self.waitlist_promotions += 1
            self._events.appendleft(
                {
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "action": action,
                    "detail": detail,
                }
            )

    def snapshot(self) -> dict:
        with self._lock:
            return {
                "idempotent_replays": self.idempotent_replays,
                "checkins_completed": self.checkins_completed,
                "waitlist_promotions": self.waitlist_promotions,
                "recent_events": list(self._events),
            }


telemetry_store = TelemetryStore()
