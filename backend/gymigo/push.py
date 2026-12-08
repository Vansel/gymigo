import json
import logging
import os
from datetime import timedelta
from zoneinfo import ZoneInfo

from pymongo.errors import DuplicateKeyError
from pywebpush import WebPushException, webpush

from .database import PROFILES
from .domain import now, parse, statistics
from .workouts import user_history

log = logging.getLogger(__name__)


def webpush_key():
    if os.getenv("VAPID_PRIVATE_KEY") and os.getenv("VAPID_SUBJECT"):
        return os.getenv("VAPID_PUBLIC_KEY") or None
    return None


def valid_endpoint(endpoint):
    host = endpoint.host or ""
    return (
        endpoint.scheme == "https" and endpoint.port in {443, None} and not endpoint.username and not endpoint.password
        and (host in {"fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"}
             or host.endswith(".notify.windows.com"))
    )


def deliver(db, owner, event, title, body, current):
    for sub in db.push_subscriptions.find({"owner": owner}):
        key = f"{sub['_id']}:{event}"
        try:
            db.notification_events.insert_one({"_id": key, "expires_at": current + timedelta(days=30)})
        except DuplicateKeyError:
            continue
        try:
            webpush(
                subscription_info={"endpoint": sub["endpoint"], "keys": sub["keys"]},
                data=json.dumps({"title": title, "body": body, "tag": event}, ensure_ascii=False),
                vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
                vapid_claims={"sub": os.environ["VAPID_SUBJECT"]},
                ttl=3600, timeout=10,
            )
        except WebPushException as error:
            status = error.response.status_code if error.response is not None else None
            if status in {404, 410}:
                db.push_subscriptions.delete_one({"_id": sub["_id"]})
            else:
                log.warning("Dostawca Web Push odrzucił komunikat (HTTP %s)", status)


def send_due(db, current=None, sender=deliver):
    if not webpush_key():
        return
    current = current or now()
    for owner in PROFILES:
        settings = db.user_settings.find_one({"_id": owner})
        if not settings or not (settings["reminders"] or settings["partner_notifications"]):
            continue
        local = current.astimezone(ZoneInfo(settings["timezone"]))
        date = local.date().isoformat()
        if settings["reminders"]:
            hh, mm = map(int, settings["reminder_time"].split(":"))
            on_pause = settings["pause_from"] and settings["pause_until"] and parse(settings["pause_from"]) <= current <= parse(settings["pause_until"])
            if not on_pause and (local.hour, local.minute) >= (hh, mm) and (
                not settings["days"] or local.weekday() in settings["days"]
            ):
                workouts = user_history(db, owner)
                report = statistics(workouts, settings, current)
                trained_today = bool(report["week_days"][local.weekday()])
                count, goal = report["week_count"], report["week_goal"]
                if not trained_today and count < goal:
                    sender(db, owner, f"reminder:{date}", "Czas na Gymigo!", f"Masz już {count} z {goal} treningów w tym tygodniu.", current)
        if settings["partner_notifications"]:
            other = next(key for key in PROFILES if key != owner)
            their_settings = db.user_settings.find_one({"_id": other})
            if their_settings["share_goal"]:
                history = user_history(db, other)
                recent = [item for item in history if item["status"] == "completed"
                          and current - timedelta(hours=12) <= parse(item["ended_at"]) <= current]
                if recent:
                    report = statistics(history, their_settings, current)
                    for item in recent:
                        summary = report["scores"][item["_id"]]
                        message = "Nowy rekord osobisty!" if summary["records"] else "Kolejny trening zaliczony!"
                        sender(db, owner, f"partner:{item['_id']}", PROFILES[other], message, current)
