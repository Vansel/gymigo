import csv
import hashlib
from datetime import timedelta
from io import StringIO
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from fastapi.responses import Response
from pymongo import ReturnDocument

from .database import PROFILES, public
from .domain import ACCESSORIES, default_settings, now, parse, statistics, week_start
from .models import Exercise, Login, Parameters, PinChange, Reaction, Settings, Subscription, Template, dump
from .push import PROGRESS_NOTIFICATIONS, valid_endpoint, webpush_key
from .security import current_profile, hash_pin, make_token, pin_matches
from .workouts import find, user_history

router = APIRouter()
PROFILE = Depends(current_profile)


@router.get("/profiles")
def profiles(request: Request):
    return [{"id": user["_id"], "name": user["name"], "locked": bool(user.get("pin_hash"))}
            for user in request.app.state.db.users.find().sort("name")]


@router.post("/session/{profile}")
def open_session(profile: str, login: Login, request: Request):
    db = request.app.state.db
    user = find(db.users, profile)
    current = now()
    failures = user.get("failed_pin", {})
    if failures.get("count", 0) >= 8 and parse(failures["until"]) > current:
        raise HTTPException(429, "Spróbuj ponownie za kilka minut")
    if not pin_matches(user, login.pin):
        if not failures or parse(failures["until"]) <= current:
            db.users.update_one({"_id": profile}, {"$set": {"failed_pin": {
                "count": 1, "until": (current + timedelta(minutes=5)).isoformat(),
            }}})
        else:
            db.users.update_one({"_id": profile}, {"$inc": {"failed_pin.count": 1}})
        raise HTTPException(401, "Niepoprawny PIN")
    db.users.update_one({"_id": profile}, {"$unset": {"failed_pin": ""}})
    return {"token": make_token(profile, user["pin_version"])}


@router.put("/profile/pin")
def change_pin(request: Request, body: PinChange, owner: str = PROFILE):
    db = request.app.state.db
    user = find(db.users, owner)
    if not pin_matches(user, body.previous):
        raise HTTPException(403, "Niepoprawny aktualny PIN")
    update = {"$inc": {"pin_version": 1}, "$set": {"pin_hash": hash_pin(body.pin) if body.pin else None}}
    result = db.users.find_one_and_update({"_id": owner, "pin_version": user["pin_version"]}, update, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(409, "PIN został zmieniony w innej sesji")
    return {"token": make_token(owner, result["pin_version"])}


@router.get("/exercises")
def list_exercises(request: Request, owner: str = PROFILE):
    db = request.app.state.db
    values = {item["exercise"]: item["parameters"] for item in db.user_exercise_settings.find({"owner": owner})}
    return [{**public(item), "personal": values.get(item["_id"])} for item in db.exercises.find().sort("name")]


@router.post("/exercises", status_code=201)
def make_exercise(body: Exercise, request: Request, owner: str = PROFILE):
    data = {"_id": str(uuid4()), **dump(body), "archived": False}
    request.app.state.db.exercises.insert_one(data)
    return public(data)


@router.put("/exercises/{key}")
def edit_exercise(key: UUID, body: Exercise, request: Request, owner: str = PROFILE):
    collection = request.app.state.db.exercises
    result = collection.find_one_and_update({"_id": str(key)}, {"$set": dump(body)}, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(404, "Nie znaleziono ćwiczenia")
    return public(result)


@router.put("/exercises/{key}/archive")
def archive_exercise(key: UUID, request: Request, archived: bool = Body(embed=True), owner: str = PROFILE):
    collection = request.app.state.db.exercises
    result = collection.find_one_and_update({"_id": str(key)}, {"$set": {"archived": archived}}, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(404, "Nie znaleziono ćwiczenia")
    return public(result)


@router.put("/exercises/{key}/personal")
def personal_exercise(key: UUID, body: Parameters | None, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    find(db.exercises, key)
    query = {"owner": owner, "exercise": str(key)}
    if body is None:
        db.user_exercise_settings.delete_one(query)
    else:
        db.user_exercise_settings.update_one(query, {"$set": {"parameters": dump(body)}}, upsert=True)
    return body


@router.get("/templates")
def list_templates(request: Request, owner: str = PROFILE):
    return [public(item) for item in request.app.state.db.workout_templates.find({"owner": owner}).sort("name")]


@router.post("/templates", status_code=201)
def create_template(body: Template, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    for item in body.items:
        find(db.exercises, item.exercise_id)
    data = {"_id": str(uuid4()), "owner": owner, **dump(body)}
    db.workout_templates.insert_one(data)
    return public(data)


@router.put("/templates/{key}")
def edit_template(key: UUID, body: Template, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    for item in body.items:
        find(db.exercises, item.exercise_id)
    result = db.workout_templates.find_one_and_update(
        {"_id": str(key), "owner": owner}, {"$set": dump(body)}, return_document=ReturnDocument.AFTER,
    )
    if not result:
        raise HTTPException(404, "Nie znaleziono szablonu")
    return public(result)


@router.delete("/templates/{key}", status_code=204)
def delete_template(key: UUID, request: Request, owner: str = PROFILE):
    if not request.app.state.db.workout_templates.delete_one({"_id": str(key), "owner": owner}).deleted_count:
        raise HTTPException(404, "Nie znaleziono szablonu")


@router.post("/templates/{key}/copy", status_code=201)
def copy_template(key: UUID, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    template = find(db.workout_templates, key)
    if template["owner"] != owner and not find(db.user_settings, template["owner"])["share_templates"]:
        raise HTTPException(404, "Nie znaleziono szablonu")
    data = {**template, "_id": str(uuid4()), "owner": owner, "name": (template["name"][:92] + " — kopia")}
    db.workout_templates.insert_one(data)
    return public(data)


def settings_view(settings):
    return {
        **default_settings(),
        **public(settings, "goal_history", "pauses", "revision", "notification_since"),
        "owned_mascot": settings.get("owned_mascot", []),
    }


@router.get("/settings")
def get_settings(request: Request, owner: str = PROFILE):
    settings = find(request.app.state.db.user_settings, owner)
    return settings_view(settings)


@router.put("/settings")
def set_settings(body: Settings, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    old = find(db.user_settings, owner)
    current = now()
    data = dump(body)
    new_preferences = ("rest_notifications", "recovery_notifications", "recovery_time", *PROGRESS_NOTIFICATIONS)
    for key in new_preferences:
        if key not in body.model_fields_set and key in old:
            data[key] = old[key]
    since = dict(old.get("notification_since", {}))
    for key in PROGRESS_NOTIFICATIONS:
        if data[key] and not old.get(key):
            since[key] = current.isoformat()
    data["notification_since"] = since
    owned = old.get("owned_mascot", [])
    if body.mascot and body.mascot not in owned:
        coins = statistics(user_history(db, owner), old)["coins"]
        if coins < ACCESSORIES[body.mascot]:
            raise HTTPException(422, "Brakuje Serowych Monet do odblokowania dodatku")
        data["owned_mascot"] = [*owned, body.mascot]
    if body.goal != old["goal"]:
        week = week_start(current.astimezone(ZoneInfo(body.timezone)).date()).isoformat()
        data["goal_history"] = [change for change in old.get("goal_history", []) if change["week"] != week]
        data["goal_history"].append({"week": week, "goal": body.goal})
    old_start = old.get("pause_from")
    old_end = old.get("pause_until")
    if old_start and old_end and (old_start, old_end) != (data["pause_from"], data["pause_until"]):
        pause_end = min(parse(old_end), current)
        if parse(old_start) <= pause_end:
            data["pauses"] = [*old.get("pauses", []), {"start": old_start, "end": pause_end.isoformat()}]
    result = db.user_settings.find_one_and_update({"_id": owner, "revision": old.get("revision")},
                                                  {"$set": data, "$inc": {"revision": 1}}, return_document=ReturnDocument.AFTER)
    if not result:
        raise HTTPException(409, "Odśwież ustawienia przed zapisem")
    return settings_view(result)


@router.get("/stats")
def stats(request: Request, owner: str = PROFILE):
    db = request.app.state.db
    return statistics(user_history(db, owner), find(db.user_settings, owner))


@router.get("/partner")
def partner(request: Request, owner: str = PROFILE):
    db = request.app.state.db
    other = next(key for key in PROFILES if key != owner)
    settings = find(db.user_settings, other)
    result = None
    if settings["share_goal"]:
        own_settings = find(db.user_settings, owner)
        other_stats = statistics(user_history(db, other), settings)
        own = statistics(user_history(db, owner), own_settings)
        result = {
            "count": other_stats["week_count"], "goal": other_stats["week_goal"],
            "combined_count": other_stats["week_count"] + own["week_count"],
            "combined_goal": other_stats["week_goal"] + own["week_goal"],
            "both_achieved": own["week_count"] >= own["week_goal"] and other_stats["week_count"] >= other_stats["week_goal"],
        }
    templates = db.workout_templates.find({"owner": other}).sort("name") if settings["share_templates"] else []
    return {
        "name": PROFILES[other], "progress": result, "templates": [public(item) for item in templates],
        "reactions": [public(item, "to") for item in db.partner_reactions.find({"to": owner}).sort("at", -1).limit(10)],
    }


@router.post("/partner/reactions", status_code=201)
def send_reaction(reaction: Reaction, request: Request, owner: str = PROFILE):
    other = next(key for key in PROFILES if key != owner)
    db = request.app.state.db
    current = now()
    key = f"{owner}:{reaction.emoji}:{int(current.timestamp()) // 60}"
    db.partner_reactions.update_one({"_id": key}, {"$setOnInsert": {
        "to": other, "from": PROFILES[owner], "at": current.isoformat(), "emoji": reaction.emoji,
    }}, upsert=True)
    return {"sent": True}


@router.get("/push/key")
def push_key(owner: str = PROFILE):
    return {"public_key": webpush_key()}


@router.put("/push/subscriptions", status_code=204)
def subscribe(body: Subscription, request: Request, owner: str = PROFILE):
    if not webpush_key() or not valid_endpoint(body.endpoint):
        raise HTTPException(422, "Ta usługa powiadomień nie jest obsługiwana")
    db = request.app.state.db
    key = hashlib.sha256(f"{owner}:{body.endpoint}".encode()).hexdigest()
    db.push_subscriptions.update_one({"_id": key}, {"$set": {"owner": owner, **dump(body)}}, upsert=True)


@router.delete("/push/subscriptions", status_code=204)
def unsubscribe(request: Request, endpoint: str = Body(embed=True), owner: str = PROFILE):
    request.app.state.db.push_subscriptions.delete_one({"owner": owner, "endpoint": endpoint})


@router.get("/export/{kind}")
def export(kind: str, request: Request, owner: str = PROFILE):
    workouts = [public(item) for item in user_history(request.app.state.db, owner) if item["status"] == "completed"]
    filename = {"Content-Disposition": f'attachment; filename="gymigo.{kind}"'}
    if kind == "json":
        from fastapi.responses import JSONResponse
        return JSONResponse(workouts, headers=filename)
    if kind == "csv":
        out = StringIO()
        writer = csv.writer(out)
        writer.writerow(["Data", "Trening", "Ćwiczenie", "Seria", "Wykonana", "Rozgrzewkowa", "Ciężar", "Powtórzenia", "Sekundy", "Metry"])
        for workout in workouts:
            writer.writerow([workout["started_at"], safe_csv(workout["name"])])
            for exercise in workout["exercises"]:
                for index, item in enumerate(exercise["sets"], 1):
                    writer.writerow([workout["started_at"], safe_csv(workout["name"]), safe_csv(exercise["name"]), index,
                                     int(item["done"]), int(item["warmup"]), *item["actual"].values()])
        return Response("\ufeff" + out.getvalue(), media_type="text/csv", headers=filename)
    raise HTTPException(404, "Nieznany format eksportu")


def safe_csv(text):
    return "'" + text if text.startswith(("=", "+", "-", "@", "\t", "\r", "\n")) else text
