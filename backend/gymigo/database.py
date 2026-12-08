import os
from uuid import NAMESPACE_URL, uuid5

from pymongo import MongoClient

from .domain import default_settings, now, week_start
from .models import Exercise, dump

PROFILES = {"aleksandra": "Aleksandra", "rafal": "Rafał"}
SEED_EXERCISES = [
    Exercise(name="Przysiad ze sztangą", muscle="Nogi", secondary="Pośladki", equipment="Sztanga"),
    Exercise(name="Wyciskanie na ławce", muscle="Klatka piersiowa", secondary="Triceps", equipment="Sztanga"),
    Exercise(name="Martwy ciąg rumuński", muscle="Nogi", secondary="Plecy", equipment="Sztanga"),
    Exercise(name="Wiosłowanie hantlami", muscle="Plecy", equipment="Hantle"),
    Exercise(name="Wyciskanie hantli nad głowę", muscle="Barki", equipment="Hantle"),
    Exercise(name="Uginanie ramion", muscle="Biceps", equipment="Hantle"),
    Exercise(name="Pompki", muscle="Klatka piersiowa", equipment="Masa ciała", measure="reps", step=1),
    Exercise(name="Deska", muscle="Brzuch", equipment="Mata", measure="time", seconds=30, rest=45, step=5),
    Exercise(name="Bieg", muscle="Całe ciało", equipment="Bez sprzętu", measure="distance", sets=1, seconds=600, meters=1500, step=100),
]


def connect():
    client = MongoClient(os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017"), serverSelectionTimeoutMS=5000)
    client.admin.command("ping")
    return client, client[os.getenv("MONGODB_DB", "gymigo")]


def initialize(db):
    db.workouts.create_index([("owner", 1), ("started_at", -1)])
    db.workouts.create_index([("owner", 1), ("exercises.exercise_id", 1), ("started_at", -1)])
    db.workouts.create_index([("owner", 1)], unique=True, partialFilterExpression={"status": "in_progress"})
    db.workout_templates.create_index([("owner", 1), ("name", 1)])
    db.user_exercise_settings.create_index([("owner", 1), ("exercise", 1)], unique=True)
    db.push_subscriptions.create_index([("owner", 1)])
    db.notification_events.create_index("expires_at", expireAfterSeconds=0)
    db.partner_reactions.create_index([("to", 1), ("at", -1)])
    for profile, name in PROFILES.items():
        db.users.update_one({"_id": profile}, {"$setOnInsert": {"name": name, "pin_version": 0}}, upsert=True)
        settings = default_settings()
        settings["goal_history"] = [{"week": week_start(now().date()).isoformat(), "goal": settings["goal"]}]
        db.user_settings.update_one({"_id": profile}, {"$setOnInsert": settings}, upsert=True)
    for exercise in SEED_EXERCISES:
        key = str(uuid5(NAMESPACE_URL, f"gymigo/exercise/{exercise.name}"))
        db.exercises.update_one({"_id": key}, {"$setOnInsert": {**dump(exercise), "archived": False}}, upsert=True)


def public(doc, *hidden):
    return {"id": doc["_id"], **{key: value for key, value in doc.items() if key not in {"_id", "owner", *hidden}}}
