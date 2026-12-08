from uuid import UUID, uuid4

from pydantic import UUID4

from fastapi import APIRouter, Depends, HTTPException, Request
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from .database import public
from .domain import exercise_parameters, now, parse, snapshot
from .models import Template, Workout, WorkoutChange, WorkoutStart, dump
from .security import current_profile

class ManualWorkout(WorkoutChange):
    id: UUID4


router = APIRouter(dependencies=[Depends(current_profile)])
PROFILE = Depends(current_profile)


def find(collection, key, owner=None):
    query = {"_id": str(key)}
    if owner is not None:
        query["owner"] = owner
    if document := collection.find_one(query):
        return document
    raise HTTPException(404, "Nie znaleziono elementu")


def user_history(db, owner):
    return sorted(db.workouts.find({"owner": owner}), key=lambda item: parse(item["started_at"]), reverse=True)


def build_snapshot(db, owner, exercise_id, default=None, before=None):
    exercise = find(db.exercises, exercise_id)
    settings = db.user_exercise_settings.find_one({"owner": owner, "exercise": str(exercise_id)})
    parameters = settings["parameters"] if settings else default or exercise_parameters(exercise)
    history = [
        item for workout in user_history(db, owner)
        if workout["status"] == "completed" and (before is None or parse(workout["started_at"]) <= before)
        for item in workout["exercises"] if item["exercise_id"] == str(exercise_id)
    ]
    return snapshot(exercise, parameters, history)


@router.get("/exercises/{key}/snapshot")
def get_snapshot(key: UUID, request: Request, owner: str = PROFILE):
    return build_snapshot(request.app.state.db, owner, key)


@router.post("/workouts", status_code=201)
def start(body: WorkoutStart, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    key = str(body.id)
    previous = db.workouts.find_one({"_id": key, "owner": owner})
    if previous:
        return public(previous)
    began = body.started_at or now()
    snapshots = []
    name = body.name
    if body.template_id:
        template = find(db.workout_templates, body.template_id, owner)
        name = name or template["name"]
        snapshots = [build_snapshot(db, owner, item["exercise_id"], item["parameters"], began) for item in template["items"]]
    if body.repeat_id:
        workout = find(db.workouts, body.repeat_id, owner)
        name = name or workout["name"]
        snapshots = [build_snapshot(db, owner, item["exercise_id"], item["parameters"], began) for item in workout["exercises"]]
    workout = Workout(name=name or "Trening", started_at=began, exercises=snapshots)
    data = {"_id": key, "owner": owner, **dump(workout), "version": 1,
            "template_id": str(body.template_id) if body.template_id else None}
    try:
        db.workouts.insert_one(data)
    except DuplicateKeyError:
        previous = db.workouts.find_one({"_id": key, "owner": owner})
        if previous:
            return public(previous)
        raise HTTPException(409, "Zakończ lub wznów istniejący trening") from None
    return public(data)


@router.post("/workouts/manual", status_code=201)
def manual(body: ManualWorkout, request: Request, owner: str = PROFILE):
    if body.status != "completed":
        raise HTTPException(422, "Wpis ręczny musi być ukończonym treningiem")
    doc = dump(body)
    key = doc.pop("id")
    collection = request.app.state.db.workouts
    data = {"_id": key, "owner": owner, **doc, "version": 1, "template_id": None}
    try:
        collection.insert_one(data)
    except DuplicateKeyError:
        previous = collection.find_one({"_id": key, "owner": owner, "status": "completed"})
        if not previous:
            raise HTTPException(409, "Nie można ponownie użyć tego identyfikatora") from None
        return public(previous)
    return public(data)


@router.get("/workouts")
def list_workouts(request: Request, owner: str = PROFILE):
    return [public(item) for item in user_history(request.app.state.db, owner)]


@router.get("/workouts/{key}")
def get_workout(key: UUID, request: Request, owner: str = PROFILE):
    return public(find(request.app.state.db.workouts, key, owner))


@router.put("/workouts/{key}")
def change(key: UUID, body: WorkoutChange, request: Request, owner: str = PROFILE):
    collection = request.app.state.db.workouts
    previous = find(collection, key, owner)
    payload = dump(body)
    version = payload.pop("version")
    if previous["status"] != "in_progress" and body.status != previous["status"]:
        raise HTTPException(422, "Zakończonego treningu nie można wznowić")
    if previous["version"] == version + 1 and all(previous[key] == value for key, value in payload.items()):
        return public(previous)
    result = collection.find_one_and_update(
        {"_id": str(key), "owner": owner, "version": version},
        {"$set": payload, "$inc": {"version": 1}},
        return_document=ReturnDocument.AFTER,
    )
    if not result:
        raise HTTPException(409, "Ten trening został zmieniony na innym urządzeniu")
    return public(result)


@router.delete("/workouts/{key}", status_code=204)
def delete_workout(key: UUID, request: Request, version: int, owner: str = PROFILE):
    collection = request.app.state.db.workouts
    find(collection, key, owner)
    if not collection.delete_one({"_id": str(key), "owner": owner, "version": version}).deleted_count:
        raise HTTPException(409, "Odśwież trening przed usunięciem")


@router.post("/workouts/{key}/template", status_code=201)
def template_from_workout(key: UUID, request: Request, owner: str = PROFILE):
    db = request.app.state.db
    workout = find(db.workouts, key, owner)
    template = Template(
        name=workout["name"], items=[
            {"exercise_id": item["exercise_id"], "parameters": item["parameters"]}
            for item in workout["exercises"] if not item["skipped"]
        ],
    )
    data = {"_id": str(uuid4()), "owner": owner, **dump(template)}
    db.workout_templates.insert_one(data)
    return public(data)
