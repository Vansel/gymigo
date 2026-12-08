import os
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

from gymigo.domain import default_settings, progression, statistics
from gymigo.main import app
from gymigo.models import Parameters, dump
from gymigo.push import send_due

FIXED = datetime(2026, 12, 8, 8, 0, tzinfo=timezone.utc)


def result(reps=12, weight=40):
    return {"weight": weight, "reps": reps, "seconds": None, "meters": None}


def exercise(*, difficulty="easy", pain=False, reps=12):
    values = result(reps=reps)
    return {
        "id": str(uuid4()), "exercise_id": str(uuid4()), "name": "Wyciskanie", "muscle": "Klatka",
        "measure": "weight", "parameters": dump(Parameters(sets=1, reps_max=12)), "difficulty": difficulty,
        "pain": pain, "skipped": False, "sets": [{"actual": values, "done": True, "warmup": False}],
    }


def workout(stamp, ex=None):
    return {
        "_id": str(uuid4()), "started_at": stamp.isoformat(), "ended_at": (stamp + timedelta(minutes=10)).isoformat(),
        "status": "completed", "exercises": [ex] if ex else [],
    }


def test_progression_uses_only_completed_work_sets():
    assert progression(exercise()) == "increase"
    assert progression(exercise(reps=11)) is None
    assert progression(exercise(difficulty="too_hard")) == "decrease"
    assert progression(exercise(difficulty="hard")) is None
    assert progression(exercise(difficulty="easy", pain=True)) == "pain"
    ex = exercise()
    ex["sets"][0]["warmup"] = True
    assert progression(ex) is None
    ex["sets"][0]["warmup"] = False
    ex["sets"].append({"actual": result(), "done": False, "warmup": False})
    assert progression(ex) is None


def test_weekly_goal_streak_and_xp_are_derived():
    settings = default_settings() | {"goal": 1}
    ex = exercise()
    dates = [FIXED - timedelta(weeks=offset) for offset in range(4)]
    history = [workout(stamp, ex) for stamp in dates]
    report = statistics(history, settings, FIXED)
    assert report["week_count"] == 1
    assert report["week_days"] == [0, 1, 0, 0, 0, 0, 0]
    assert report["streak"] == 4
    assert report["xp"] == 4 * (50 + 10) + 10 + 4 * 100 + 200
    assert sum(len(score["records"]) for score in report["scores"].values()) == 1
    assert statistics(history[1:], settings, FIXED)["xp"] == 3 * (50 + 10) + 10 + 3 * 100


def test_scheduled_break_preserves_streak():
    history = [workout(FIXED - timedelta(weeks=2)), workout(FIXED)]
    base = default_settings() | {"goal": 1}
    assert statistics(history, base, FIXED)["streak"] == 1
    pause = {
        "pause_from": (FIXED - timedelta(weeks=1, days=1)).isoformat(),
        "pause_until": (FIXED - timedelta(days=2)).isoformat(),
    }
    assert statistics(history, base | pause, FIXED)["streak"] == 2


@pytest.fixture
def live(monkeypatch):
    address = os.getenv("GYMIGO_TEST_MONGO_URI")
    if not address:
        pytest.skip("Ustaw GYMIGO_TEST_MONGO_URI, aby uruchomić testy integracyjne MongoDB")
    name = "gymigo_test_" + uuid4().hex
    monkeypatch.setenv("GYMIGO_DEV", "1")
    monkeypatch.setenv("MONGODB_URI", address)
    monkeypatch.setenv("MONGODB_DB", name)
    try:
        with TestClient(app) as client:
            yield client
    finally:
        with MongoClient(address) as client:
            client.drop_database(name)


def login(client, profile="aleksandra", pin=""):
    response = client.post(f"/api/session/{profile}", json={"pin": pin})
    assert response.status_code == 200
    return {"X-Gymigo-Session": response.json()["token"]}


def workout_body(view):
    return {key: value for key, value in view.items() if key not in {"id", "template_id"}}


def template(client, user, entry):
    response = client.post("/api/templates", headers=user, json={
        "name": "Plan A", "items": [{"exercise_id": entry["id"], "parameters": {"sets": 1, "weight": 40}}],
    })
    assert response.status_code == 201
    return response.json()


def test_save_resume_and_snapshot_survives_template_and_catalog_change(live):
    user = login(live)
    exercise = next(item for item in live.get("/api/exercises", headers=user).json() if item["measure"] == "weight")
    plan = template(live, user, exercise)
    response = live.post("/api/workouts", headers=user, json={"id": str(uuid4()), "template_id": plan["id"]})
    assert response.status_code == 201
    active = response.json()
    key = active["id"]
    body = workout_body(active)
    saved_set = body["exercises"][0]["sets"][0]
    saved_set["actual"]["reps"] = 12
    saved_set["done"] = True
    body["rest_until"] = (datetime.now(timezone.utc) + timedelta(seconds=90)).isoformat()
    first = live.put(f"/api/workouts/{key}", headers=user, json=body)
    repeated = live.put(f"/api/workouts/{key}", headers=user, json=body)
    assert first.status_code == repeated.status_code == 200, first.text
    assert first.json()["version"] == repeated.json()["version"] == 2
    assert live.put(f"/api/workouts/{key}", headers=user, json={**body, "notes": "stara wersja"}).status_code == 409
    updated_plan = live.put(f"/api/templates/{plan['id']}", headers=user, json={"name": "Inny", "items": []})
    assert updated_plan.status_code == 200
    new_exercise = {k: v for k, v in exercise.items() if k not in {"id", "archived", "personal"}}
    new_exercise["name"] = "Przemianowane"
    assert live.put(f"/api/exercises/{exercise['id']}", headers=user, json=new_exercise).status_code == 200
    resumed = live.get(f"/api/workouts/{key}", headers=user).json()
    assert resumed["name"] == "Plan A"
    assert resumed["exercises"][0]["name"] == exercise["name"]
    assert resumed["exercises"][0]["sets"][0]["planned"]["reps"] == 8
    assert resumed["exercises"][0]["sets"][0]["actual"]["reps"] == 12
    assert resumed["rest_until"] is not None
    final = workout_body(resumed) | {"status": "completed", "ended_at": datetime.now(timezone.utc).isoformat()}
    assert live.put(f"/api/workouts/{key}", headers=user, json=final).status_code == 200
    xp = live.get("/api/stats", headers=user).json()["xp"]
    assert xp == 70
    assert live.put(f"/api/workouts/{key}", headers=user, json=final).status_code == 200
    assert live.get("/api/stats", headers=user).json()["xp"] == xp
    assert live.delete(f"/api/workouts/{key}?version=3", headers=user).status_code == 204
    assert live.get("/api/stats", headers=user).json()["xp"] == 0


def test_profile_isolation_and_pin(live):
    own = login(live)
    partner = login(live, "rafal")
    ex = live.get("/api/exercises", headers=own).json()[0]
    plan = template(live, own, ex)
    assert live.get("/api/templates", headers=partner).json() == []
    assert live.post(f"/api/templates/{plan['id']}/copy", headers=partner).status_code == 404
    assert live.put(f"/api/exercises/{ex['id']}/personal", headers=own, json={"weight": 17.5}).status_code == 200
    assert live.get("/api/exercises", headers=partner).json()[0]["personal"] is None
    workout_id = str(uuid4())
    assert live.post("/api/workouts", headers=own, json={"id": workout_id}).status_code == 201
    assert live.get(f"/api/workouts/{workout_id}", headers=partner).status_code == 404
    assert live.post("/api/workouts", headers=own, json={"id": str(uuid4())}).status_code == 409
    assert live.put("/api/profile/pin", headers=own, json={"previous": "", "pin": "1234"}).status_code == 200
    assert live.get("/api/settings", headers=own).status_code == 401
    assert live.post("/api/session/aleksandra", json={"pin": ""}).status_code == 401
    assert live.get("/api/settings", headers=login(live, pin="1234")).status_code == 200


def test_notification_claim_is_deduplicated(live, monkeypatch):
    import gymigo.push as push

    for key in ("PUBLIC_KEY", "PRIVATE_KEY", "SUBJECT"):
        monkeypatch.setenv("VAPID_" + key, "test")
    db = live.app.state.db
    db.user_settings.update_one({"_id": "aleksandra"}, {"$set": {"reminders": True}})
    db.push_subscriptions.insert_one({"_id": "test-sub", "owner": "aleksandra", "endpoint": "https://fcm.googleapis.com/fcm/send/testing", "keys": {}})
    sent = []
    monkeypatch.setattr(push, "webpush", lambda **message: sent.append(message))
    send_due(db, FIXED)
    send_due(db, FIXED + timedelta(minutes=25))
    assert len(sent) == 1
    assert db.notification_events.count_documents({}) == 1


def test_new_notification_preferences_are_optional_and_backward_compatible(live):
    user = login(live)
    db = live.app.state.db
    db.user_settings.update_one({"_id": "aleksandra"}, {"$unset": {
        "completion_notifications": "", "recovery_time": "",
    }})
    settings = live.get("/api/settings", headers=user).json()
    assert settings["completion_notifications"] is False
    assert settings["recovery_time"] == "19:00"
    response = live.put("/api/settings", headers=user, json={
        "rest_notifications": True, "completion_notifications": True, "recovery_time": "17:45",
    })
    assert response.status_code == 200
    updated = response.json()
    assert updated["rest_notifications"] and updated["completion_notifications"]
    assert updated["level_notifications"] is False
    assert updated["recovery_time"] == "17:45"
    assert "notification_since" not in updated
    legacy = live.put("/api/settings", headers=user, json={"reminders": True}).json()
    assert legacy["recovery_time"] == "17:45"
    assert legacy["completion_notifications"] is True


def test_rest_and_recovery_only_fire_for_the_right_schedule(live, monkeypatch):
    import gymigo.push as push

    for key in ("PUBLIC_KEY", "PRIVATE_KEY", "SUBJECT"):
        monkeypatch.setenv("VAPID_" + key, "test")
    db = live.app.state.db
    db.user_settings.update_one({"_id": "aleksandra"}, {"$set": {
        "rest_notifications": True, "recovery_notifications": True,
        "recovery_time": "08:00", "days": [0, 2, 4],
    }})
    db.push_subscriptions.insert_one({"_id": "test-sub", "owner": "aleksandra", "endpoint": "https://fcm.googleapis.com/fcm/send/testing", "keys": {}})
    sent = []
    monkeypatch.setattr(push, "webpush", lambda **message: sent.append(message))
    timer = workout(FIXED - timedelta(minutes=5)) | {
        "owner": "aleksandra", "status": "in_progress", "rest_until": FIXED.isoformat(),
    }
    db.workouts.insert_one(timer)
    send_due(db, FIXED - timedelta(seconds=1))
    assert not sent
    send_due(db, FIXED)
    send_due(db, FIXED + timedelta(seconds=10))
    assert [message["ttl"] for message in sent] == [60]
    assert "Koniec odpoczynku" in sent[0]["data"]
    db.workouts.delete_one({"_id": timer["_id"]})
    send_due(db, FIXED)
    send_due(db, FIXED + timedelta(minutes=1))
    assert len(sent) == 2
    assert "Dzień regeneracji" in sent[1]["data"]
    tomorrow = FIXED + timedelta(days=1)
    send_due(db, tomorrow)
    assert len(sent) == 2


def test_completion_achievement_and_level_notifications_are_independent(live, monkeypatch):
    import gymigo.push as push

    monkeypatch.setattr(push, "webpush_key", lambda: "test")
    db = live.app.state.db
    db.user_settings.update_one({"_id": "aleksandra"}, {"$set": {
        "goal": 1, "goal_history": [], "completion_notifications": True,
        "achievement_notifications": True, "level_notifications": True,
        "notification_since": {"completion_notifications": FIXED.isoformat()},
    }})
    earlier = workout(FIXED - timedelta(days=1)) | {"owner": "rafal", "name": "Partner"}
    recent = workout(FIXED - timedelta(minutes=11)) | {"owner": "aleksandra", "name": "Plan A"}
    db.workouts.insert_many([recent, earlier])
    sent = []

    def sender(_db, owner, event, title, body, _current):
        sent.append((owner, event, title, body))

    send_due(db, FIXED, sender=sender)
    assert sent == [
        ("aleksandra", "achievement:first", "Nowe osiągnięcie", "First Squeak"),
        ("aleksandra", "level:2", "Gymigo awansował!", "Poziom 2 · Rookie Rat"),
    ]
    db.user_settings.update_one({"_id": "aleksandra"}, {"$set": {
        "achievement_notifications": False, "level_notifications": False,
        "notification_since": {"completion_notifications": (FIXED - timedelta(minutes=2)).isoformat()},
    }})
    sent.clear()
    send_due(db, FIXED, sender=sender)
    assert sent == [
        ("aleksandra", f"completed:{recent['_id']}", "Trening zakończony", "Gymigo świętuje: Plan A zaliczony!"),
    ]
