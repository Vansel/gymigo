from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4
from zoneinfo import ZoneInfo

from .models import Parameters, Settings, dump

UTC = timezone.utc
RANKS = [
    (0, "Baby Rat"), (150, "Rookie Rat"), (500, "Gym Rat"), (1000, "Buff Rat"),
    (2000, "Iron Rat"), (3500, "Beast Rat"), (6000, "Titan Rat"), (10000, "Ratzilla"),
]
ACCESSORIES = {"sport": 2, "gold": 5, "royal": 10}
BADGES = {
    "first": ("First Squeak", "Pierwszy ukończony trening", "🐀"),
    "ten": ("Cheese Collector", "10 ukończonych treningów", "🧀"),
    "twentyfive": ("Silver Tail", "25 ukończonych treningów", "🥈"),
    "fifty": ("Iron Addiction", "50 ukończonych treningów", "🏋️"),
    "hundred": ("Century Rat", "100 ukończonych treningów", "💯"),
    "record": ("Rat Power", "Pierwszy rekord osobisty", "💪"),
    "streak": ("Rat on Fire", "4 tygodnie z osiągniętym celem", "🔥"),
    "unbreakable": ("Unbreakable Rat", "12 tygodni z osiągniętym celem", "💎"),
    "month": ("Month of Cheese", "Realizacja wszystkich celów w zakończonym miesiącu", "📅"),
    "return": ("Rat Resurrection", "Powrót po 14 dniach przerwy", "🧟"),
    "royal": ("Rat Royalty", "Najwyższa ranga", "👑"),
}


def now():
    return datetime.now(UTC)


def parse(value):
    return datetime.fromisoformat(value).astimezone(UTC)


def week_start(day):
    return day - timedelta(days=day.weekday())


def work_sets(exercise):
    if exercise.get("skipped"):
        return []
    return [item["actual"] for item in exercise["sets"] if item["done"] and not item["warmup"]]


def duration(workout):
    if not workout.get("ended_at"):
        return 0
    return max(0, round((parse(workout["ended_at"]) - parse(workout["started_at"])).total_seconds()))


def volume(workout):
    return round(sum(
        (item["weight"] or 0) * (item["reps"] or 0)
        for exercise in workout["exercises"] if exercise["measure"] == "weight"
        for item in work_sets(exercise)
    ), 2)


def progression(exercise):
    if exercise.get("skipped"):
        return None
    sets = work_sets(exercise)
    if exercise.get("pain"):
        return "pain"
    if not sets:
        return None
    if exercise.get("difficulty") == "too_hard":
        return "decrease"
    params = exercise["parameters"]
    if exercise.get("difficulty") != "easy" or len(sets) < params["sets"]:
        return None
    warmups = sum(item["warmup"] for item in exercise["sets"])
    if len(sets) < len(exercise["sets"]) - warmups:
        return None
    required = {
        "weight": {"reps": params["reps_max"]},
        "reps": {"reps": params["reps_max"]},
        "time": {"seconds": params["seconds"]},
        "distance": {"seconds": params["seconds"], "meters": params["meters"]},
    }[exercise["measure"]]
    if all(all(goal is not None and (item[key] or 0) >= goal for key, goal in required.items()) for item in sets):
        return "increase"
    return None


def snapshot(exercise, parameters, history):
    measure = exercise["measure"]
    matched = next((item for item in history if item["measure"] == measure and work_sets(item)), None)
    previous = work_sets(matched) if matched else []
    values = {"weight": None, "reps": None, "seconds": None, "meters": None}
    if measure in ("weight", "reps"):
        values["reps"] = parameters["reps_min"]
    if measure == "weight":
        values["weight"] = parameters["weight"]
    if measure in ("time", "distance"):
        values["seconds"] = parameters["seconds"]
    if measure == "distance":
        values["meters"] = parameters["meters"]
    planned = [
        previous[min(index, len(previous) - 1)] if previous else values
        for index in range(parameters["sets"])
    ]
    return {
        "id": str(uuid4()), "exercise_id": exercise["_id"], "name": exercise["name"],
        "muscle": exercise["muscle"], "measure": measure, "parameters": parameters,
        "sets": [
            {"id": str(uuid4()), "planned": item, "actual": item.copy(), "done": False, "warmup": False}
            for item in planned
        ],
        "previous": previous[0] if previous else None, "suggestion": progression(matched) if matched else None,
        "difficulty": None, "pain": False, "skipped": False, "notes": "",
    }


def exercise_parameters(exercise):
    return dump(Parameters(**{key: exercise[key] for key in Parameters.model_fields}))


def statistics(workouts, settings, moment=None):
    zone = ZoneInfo(settings["timezone"])
    today = (moment or now()).astimezone(zone).date()
    current_week = week_start(today)
    complete = sorted(
        (workout for workout in workouts if workout["status"] == "completed"),
        key=lambda item: (parse(item["started_at"]), item["_id"]),
    )
    day_counts, weeks, muscles = Counter(), Counter(), Counter()
    best, previous, scores = {}, {}, {}
    points = defaultdict(list)
    last_day = None
    returns = 0

    for workout in complete:
        day = parse(workout["started_at"]).astimezone(zone).date()
        day_counts[day] += 1
        weeks[week_start(day)] += 1
        bonus = 0
        new_records = []
        all_done = bool(workout["exercises"])
        for exercise in workout["exercises"]:
            sets = work_sets(exercise)
            all_done &= len(sets) >= exercise["parameters"]["sets"] and all(item["done"] for item in exercise["sets"] if not item["warmup"])
            if not sets:
                continue
            muscles[exercise["muscle"]] += 1
            key = (exercise["exercise_id"], exercise["measure"])
            previous[key] = exercise
            fields = {
                "weight": ("weight", "reps"), "reps": ("reps",),
                "time": ("seconds",), "distance": ("meters", "seconds"),
            }[exercise["measure"]]
            result = max(sets, key=lambda item: tuple(item[field] or 0 for field in fields))
            value = tuple(result[field] or 0 for field in fields)
            if value > (best[key]["value"] if key in best else (0,) * len(fields)):
                record = {"exercise_id": key[0], "name": exercise["name"], "measure": key[1],
                          "value": value, "result": result, "date": day.isoformat()}
                best[key] = record
                new_records.append(record)
            points[key].append({
                "date": day.isoformat(), **result,
                "volume": round(sum((item["weight"] or 0) * (item["reps"] or 0) for item in sets), 2),
            })
        bonus += 10 * len(new_records)
        if last_day and (day - last_day).days >= 14:
            bonus += 50
            returns += 1
        last_day = day
        scores[workout["_id"]] = {
            "xp": 50 + 10 * all_done + bonus, "records": new_records,
            "seconds": duration(workout), "volume": volume(workout),
            "sets": sum(len(work_sets(item)) for item in workout["exercises"]),
        }

    goal_history = sorted(settings.get("goal_history", []), key=lambda change: change["week"])

    def goal_for(week):
        return next((change["goal"] for change in reversed(goal_history) if change["week"] <= week.isoformat()),
                    goal_history[0]["goal"] if goal_history else settings["goal"])

    pauses = settings.get("pauses", [])
    if settings.get("pause_from") and settings.get("pause_until"):
        pauses = [*pauses, {"start": settings["pause_from"], "end": settings["pause_until"]}]

    def paused(week):
        return any(
            week + timedelta(days=6) >= parse(item["start"]).astimezone(zone).date()
            and week <= parse(item["end"]).astimezone(zone).date()
            for item in pauses
        )

    achieved = {week for week, count in weeks.items() if count >= goal_for(week) and week <= current_week}
    streak = 0
    longest = 0
    streak_bonus = 0
    week = min(weeks, default=current_week)
    while week <= current_week:
        if week in achieved:
            streak += 1
            longest = max(streak, longest)
            if streak == 4:
                streak_bonus += 200
        elif week != current_week and not paused(week):
            streak = 0
        week += timedelta(days=7)
    monthly = defaultdict(list)
    week = min(weeks, default=current_week)
    if week.day > 7:
        week = (week.replace(day=1) + timedelta(days=(7 - week.replace(day=1).weekday()) % 7))
    while week < current_week:
        monthly[(week.year, week.month)].append(week)
        week += timedelta(days=7)
    monthly_badge = any(month < (today.year, today.month) and all(week in achieved for week in month_weeks)
                        for month, month_weeks in monthly.items())
    xp = sum(score["xp"] for score in scores.values()) + 100 * len(achieved) + streak_bonus
    rank_index = max(index for index, (threshold, _) in enumerate(RANKS) if threshold <= xp)
    unlocked = [
        key for key, criterion in {
            "first": len(complete) >= 1, "ten": len(complete) >= 10, "twentyfive": len(complete) >= 25,
            "fifty": len(complete) >= 50, "hundred": len(complete) >= 100, "record": bool(best),
            "streak": longest >= 4, "unbreakable": longest >= 12, "month": monthly_badge,
            "return": returns > 0, "royal": xp >= 10000,
        }.items() if criterion
    ]
    return {
        "today": today.isoformat(), "week_start": current_week.isoformat(), "week_count": weeks[current_week],
        "week_goal": goal_for(current_week),
        "week_days": [day_counts[current_week + timedelta(days=offset)] for offset in range(7)],
        "streak": streak, "xp": xp, "rank": RANKS[rank_index][1], "level": rank_index + 1,
        "rank_floor": RANKS[rank_index][0], "next_xp": RANKS[rank_index + 1][0] if rank_index + 1 < len(RANKS) else None,
        "coins": max(0, len(complete) + len(achieved) * 2 - sum(ACCESSORIES[item] for item in settings.get("owned_mascot", []))), "total": len(complete),
        "month_count": sum(count for day, count in day_counts.items() if (day.year, day.month) == (today.year, today.month)),
        "year_count": sum(count for day, count in day_counts.items() if day.year == today.year),
        "total_seconds": sum(score["seconds"] for score in scores.values()),
        "total_sets": sum(score["sets"] for score in scores.values()),
        "total_volume": round(sum(score["volume"] for score in scores.values()), 2),
        "scores": scores, "records": list(best.values()), "muscles": dict(muscles),
        "trends": [
            {"exercise_id": key[0], "name": previous[key]["name"], "measure": key[1], "points": entries,
             "per_week": round(len({entry["date"] for entry in entries}) / max(1, ((today - date.fromisoformat(entries[0]["date"])).days + 1) / 7), 2)}
            for key, entries in points.items()
        ],
        "suggestions": [
            {"exercise_id": key[0], "name": exercise["name"], "kind": suggestion}
            for key, exercise in previous.items() if (suggestion := progression(exercise))
        ],
        "badges": [
            {"id": key, "name": badge[0], "description": badge[1], "emoji": badge[2], "unlocked": key in unlocked}
            for key, badge in BADGES.items()
        ],
    }


def default_settings():
    return dump(Settings())
