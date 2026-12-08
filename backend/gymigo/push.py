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
PROGRESS_NOTIFICATIONS = ("completion_notifications", "achievement_notifications", "level_notifications")
RECENT_COMPLETION = timedelta(hours=12)
REST_WINDOW = timedelta(seconds=90)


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
                ttl=60 if event.startswith("rest:") else 3600, timeout=10,
            )
        except WebPushException as error:
            status = error.response.status_code if error.response is not None else None
            if status in {404, 410}:
                db.push_subscriptions.delete_one({"_id": sub["_id"]})
            else:
                log.warning("Dostawca Web Push odrzucił komunikat (HTTP %s)", status)


def time_reached(local, value):
    return (local.hour, local.minute) >= tuple(map(int, value.split(":")))


def send_training_schedule(db, owner, settings, history, local, current, sender):
    day = local.date().isoformat()
    active = next((item for item in history if item["status"] == "in_progress"), None)
    if settings.get("rest_notifications") and active and active.get("rest_until"):
        end = parse(active["rest_until"])
        if end <= current < end + REST_WINDOW:
            sender(db, owner, f"rest:{active['_id']}:{end.isoformat()}",
                   "Koniec odpoczynku", "Gymigo jest gotowy na kolejną serię.", current)

    if active:
        return
    days = settings["days"]
    on_pause = bool(settings["pause_from"] and settings["pause_until"]
                    and parse(settings["pause_from"]) <= current <= parse(settings["pause_until"]))
    workout_due = (settings["reminders"] and not on_pause and (not days or local.weekday() in days)
                   and time_reached(local, settings["reminder_time"]))
    recovery_due = (settings.get("recovery_notifications")
                    and time_reached(local, settings.get("recovery_time", "19:00")))
    if not (workout_due or recovery_due):
        return

    report = statistics(history, settings, current)
    if report["week_days"][local.weekday()]:
        return
    count, goal = report["week_count"], report["week_goal"]
    if workout_due and count < goal:
        sender(db, owner, f"reminder:{day}", "Czas na Gymigo!",
               f"Masz już {count} z {goal} treningów w tym tygodniu.", current)
    if recovery_due and (on_pause or count >= goal or (days and local.weekday() not in days)):
        sender(db, owner, f"recovery:{day}", "Dzień regeneracji",
               "Gymigo odpoczywa. Ty też możesz dziś złapać oddech.", current)


def completed_workouts(history, current):
    return sorted(
        ((ended_at, item["_id"], item) for item in history if item["status"] == "completed"
         and (ended_at := parse(item["ended_at"])) <= current),
        key=lambda entry: (entry[0], entry[1]),
    )


def send_progress(db, owner, settings, history, current, sender):
    since = settings.get("notification_since", {})
    cutoff = current - RECENT_COMPLETION
    starts = {
        key: max(cutoff, parse(since[key])) if key in since else cutoff
        for key in PROGRESS_NOTIFICATIONS if settings.get(key)
    }
    if not starts:
        return
    completed = completed_workouts(history, current)
    earliest = min(starts.values())
    for index, (ended_at, workout_id, workout) in enumerate(completed):
        if ended_at < earliest:
            continue
        if "completion_notifications" in starts and ended_at >= starts["completion_notifications"]:
            sender(db, owner, f"completed:{workout_id}", "Trening zakończony",
                   f"Gymigo świętuje: {workout['name']} zaliczony!", current)

        achievements = "achievement_notifications" in starts and ended_at >= starts["achievement_notifications"]
        level = "level_notifications" in starts and ended_at >= starts["level_notifications"]
        if not (achievements or level):
            continue
        earlier = [entry[2] for entry in completed[:index]]
        before = statistics(earlier, settings, ended_at)
        after = statistics([*earlier, workout], settings, ended_at)
        if achievements:
            already_earned = {badge["id"] for badge in before["badges"] if badge["unlocked"]}
            for badge in after["badges"]:
                if badge["unlocked"] and badge["id"] not in already_earned:
                    sender(db, owner, f"achievement:{badge['id']}", "Nowe osiągnięcie", badge["name"], current)
        if level and after["level"] > before["level"]:
            sender(db, owner, f"level:{after['level']}", "Gymigo awansował!",
                   f"Poziom {after['level']} · {after['rank']}", current)


def send_partner_updates(db, owner, current, sender):
    other = next(key for key in PROFILES if key != owner)
    settings = db.user_settings.find_one({"_id": other})
    if not settings or not settings["share_goal"]:
        return
    history = user_history(db, other)
    recent = [key for ended_at, key, _ in completed_workouts(history, current)
              if ended_at >= current - RECENT_COMPLETION]
    if recent:
        report = statistics(history, settings, current)
        for key in recent:
            message = "Nowy rekord osobisty!" if report["scores"][key]["records"] else "Kolejny trening zaliczony!"
            sender(db, owner, f"partner:{key}", PROFILES[other], message, current)


def send_due(db, current=None, sender=deliver):
    if not webpush_key():
        return
    current = current or now()
    for owner in PROFILES:
        settings = db.user_settings.find_one({"_id": owner})
        if not settings:
            continue
        if any(settings.get(key) for key in ("reminders", "rest_notifications", "recovery_notifications", *PROGRESS_NOTIFICATIONS)):
            history = user_history(db, owner)
            local = current.astimezone(ZoneInfo(settings["timezone"]))
            send_training_schedule(db, owner, settings, history, local, current, sender)
            send_progress(db, owner, settings, history, current, sender)
        if settings["partner_notifications"]:
            send_partner_updates(db, owner, current, sender)
