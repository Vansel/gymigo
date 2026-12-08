from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, HttpUrl, StringConstraints, field_validator, model_validator

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Number = Annotated[float, Field(ge=0, le=1_000_000, allow_inf_nan=False)]
Measure = Literal["weight", "reps", "time", "distance"]
Difficulty = Literal["easy", "optimal", "hard", "too_hard"]
Pin = Annotated[str, StringConstraints(pattern=r"^(?:[0-9]{4,8})?$")]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Parameters(Model):
    sets: int = Field(default=3, ge=1, le=30)
    reps_min: int = Field(default=8, ge=1, le=1000)
    reps_max: int = Field(default=12, ge=1, le=1000)
    weight: Number | None = None
    seconds: Number | None = None
    meters: Number | None = None
    rest: int = Field(default=90, ge=0, le=3600)
    step: Number = 2.5

    @model_validator(mode="after")
    def check_range(self):
        if self.reps_min > self.reps_max:
            raise ValueError("Dolna granica powtórzeń przekracza górną")
        return self


class Exercise(Parameters):
    name: Text
    muscle: Text
    secondary: str = Field(default="", max_length=100)
    measure: Measure = "weight"
    equipment: Text = "Hantle"
    description: str = Field(default="", max_length=4000)
    media: HttpUrl | None = None


class TemplateItem(Model):
    exercise_id: UUID
    parameters: Parameters


class Template(Model):
    name: Text
    items: list[TemplateItem] = Field(default_factory=list, max_length=60)


class Values(Model):
    weight: Number | None = None
    reps: int | None = Field(default=None, ge=0, le=1000)
    seconds: Number | None = None
    meters: Number | None = None


class WorkoutSet(Model):
    id: UUID
    planned: Values
    actual: Values
    done: bool = False
    warmup: bool = False


class WorkoutExercise(Model):
    id: UUID
    exercise_id: UUID
    name: Text
    muscle: Text
    measure: Measure
    parameters: Parameters
    sets: list[WorkoutSet] = Field(max_length=60)
    previous: Values | None = None
    suggestion: Literal["increase", "decrease", "pain"] | None = None
    difficulty: Difficulty | None = None
    pain: bool = False
    skipped: bool = False
    notes: str = Field(default="", max_length=2000)

    @model_validator(mode="after")
    def check_sets(self):
        if len({item.id for item in self.sets}) != len(self.sets):
            raise ValueError("Identyfikatory serii muszą być unikalne")
        for item in self.sets:
            required = {
                "weight": ("weight", "reps"), "reps": ("reps",),
                "time": ("seconds",), "distance": ("seconds", "meters"),
            }[self.measure]
            if item.done and any(getattr(item.actual, key) is None for key in required):
                raise ValueError("Uzupełnij wynik wykonanej serii")
        return self


class WorkoutStart(Model):
    id: UUID
    name: Text | None = None
    started_at: AwareDatetime | None = None
    template_id: UUID | None = None
    repeat_id: UUID | None = None

    @model_validator(mode="after")
    def one_source(self):
        if self.template_id and self.repeat_id:
            raise ValueError("Wybierz szablon albo poprzedni trening")
        return self


class Workout(Model):
    name: Text
    started_at: AwareDatetime
    ended_at: AwareDatetime | None = None
    status: Literal["in_progress", "completed", "cancelled"] = "in_progress"
    notes: str = Field(default="", max_length=4000)
    mood: Literal["great", "good", "tired"] | None = None
    rest_until: AwareDatetime | None = None
    exercises: list[WorkoutExercise] = Field(default_factory=list, max_length=60)

    @model_validator(mode="after")
    def check_workout(self):
        if self.status == "completed" and not self.ended_at:
            raise ValueError("Ukończony trening wymaga końcowej daty")
        if self.ended_at and self.ended_at < self.started_at:
            raise ValueError("Koniec treningu poprzedza początek")
        if len({item.id for item in self.exercises}) != len(self.exercises):
            raise ValueError("Identyfikatory ćwiczeń muszą być unikalne")
        return self


class WorkoutChange(Workout):
    version: int = Field(ge=1)


ReminderTime = Annotated[str, Field(pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")]


class Settings(Model):
    goal: int = Field(default=3, ge=1, le=14)
    days: list[int] = Field(default_factory=list, max_length=7)
    reminder_time: ReminderTime = "08:00"
    recovery_time: ReminderTime = "19:00"
    timezone: str = Field(default="Europe/Warsaw", max_length=80)
    reminders: bool = False
    rest_notifications: bool = False
    completion_notifications: bool = False
    recovery_notifications: bool = False
    achievement_notifications: bool = False
    level_notifications: bool = False
    partner_notifications: bool = False
    share_goal: bool = False
    share_templates: bool = False
    pause_from: AwareDatetime | None = None
    pause_until: AwareDatetime | None = None
    mascot: Literal["", "sport", "gold", "royal"] = ""

    @field_validator("timezone")
    @classmethod
    def check_timezone(cls, value):
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError):
            raise ValueError("Podaj strefę czasową IANA") from None
        return value

    @field_validator("days")
    @classmethod
    def check_days(cls, value):
        if any(day < 0 or day > 6 for day in value):
            raise ValueError("Dni tygodnia powinny być liczbami od 0 do 6")
        return sorted(set(value))

    @model_validator(mode="after")
    def check_pause(self):
        if self.pause_from and self.pause_until and self.pause_from > self.pause_until:
            raise ValueError("Sprawdź zakres dat przerwy")
        return self


class Login(Model):
    pin: Pin = ""


class PinChange(Model):
    previous: Pin = ""
    pin: Pin = ""


class PushKeys(Model):
    p256dh: str = Field(pattern=r"^[A-Za-z0-9_-]{80,90}={0,2}$")
    auth: str = Field(pattern=r"^[A-Za-z0-9_-]{20,24}={0,2}$")


class Subscription(Model):
    endpoint: HttpUrl
    keys: PushKeys


class Reaction(Model):
    emoji: Literal["💪", "👏", "🧀", "🔥"]


def dump(model: BaseModel) -> dict:
    return model.model_dump(mode="json")
