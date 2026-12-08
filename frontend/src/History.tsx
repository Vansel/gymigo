import { useState } from "react";
import { ArrowDownToLine, ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Clock3, Dumbbell, List, Plus, Trophy } from "lucide-react";
import { dateKey, dateLabel, dayNames, dayOffset, duration, formatValues, number } from "./format";
import type { Data, Workout } from "./types";
import { Empty, Mascot, Panel } from "./ui";

export function History({ data, open, manual, download }: {
  data: Data; open: (id: string) => void; manual: () => void; download: (kind: "json" | "csv") => void;
}) {
  const { timezone } = data.settings;
  const [mode, setMode] = useState<"list" | "calendar">("list");
  const [month, setMonth] = useState(data.stats.today.slice(0, 7));
  const [day, selectDay] = useState("");
  const [template, setTemplate] = useState("");
  const [exercise, setExercise] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const workouts = data.workouts.filter(item => item.status === "completed" &&
    (!template || template === item.template_id) &&
    (!exercise || item.exercises.some(entry => entry.exercise_id === exercise)) &&
    (!from || dateKey(item.started_at, timezone) >= from) &&
    (!until || dateKey(item.started_at, timezone) <= until));
  const monthly = workouts.filter(item => dateKey(item.started_at, timezone).startsWith(month));
  const filtered = mode === "list" ? workouts : monthly.filter(item => !day || dateKey(item.started_at, timezone) === day);
  const beginning = month + "-01";
  const first = dayOffset(beginning, -((new Date(beginning + "T12:00Z").getUTCDay() + 6) % 7));
  const nextMonth = (step: number) => {
    const date = new Date(beginning + "T12:00Z");
    date.setUTCMonth(date.getUTCMonth() + step);
    setMonth(date.toISOString().slice(0, 7));
    selectDay("");
  };
  const filterExercises = new Map(data.exercises.map(item => [item.id, item.name]));
  const filterTemplates = new Map(data.templates.map(item => [item.id, item.name]));
  for (const workout of data.workouts) {
    if (workout.template_id && !filterTemplates.has(workout.template_id)) filterTemplates.set(workout.template_id, workout.name);
    for (const item of workout.exercises) if (!filterExercises.has(item.exercise_id)) filterExercises.set(item.exercise_id, item.name);
  }

  return <div className="stack">
    <div className="page-intro split"><div><h1>Historia</h1><p>Każdy zapis to kawałek Twojej drogi.</p></div>
      <button className="button primary" onClick={manual}><Plus size={18} /> Dodaj trening</button></div>
    <Panel>
      <div className="split history-controls"><div className="segmented">
        <button className={mode === "list" ? "selected" : ""} onClick={() => setMode("list")}><List size={17} /> Lista</button>
        <button className={mode === "calendar" ? "selected" : ""} onClick={() => setMode("calendar")}><CalendarDays size={17} /> Kalendarz</button>
      </div><div className="inline export"><button className="text-button" onClick={() => download("csv")}><ArrowDownToLine size={16} /> CSV</button>
        <button className="text-button" onClick={() => download("json")}><ArrowDownToLine size={16} /> JSON</button></div></div>
      <details className="filter"><summary>Filtry</summary><div className="form-grid">
        <label>Od<input type="date" value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label>Do<input type="date" value={until} onChange={event => setUntil(event.target.value)} /></label>
        <label>Szablon<select value={template} onChange={event => setTemplate(event.target.value)}><option value="">Wszystkie</option>
          {[...filterTemplates].map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        <label>Ćwiczenie<select value={exercise} onChange={event => setExercise(event.target.value)}><option value="">Wszystkie</option>
          {[...filterExercises].map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
      </div></details>
    </Panel>
    {mode === "calendar" && <Panel title={dateLabel(beginning, "UTC", { month: "long", year: "numeric" })}
      action={<div className="inline"><button className="icon-button" aria-label="Poprzedni miesiąc" onClick={() => nextMonth(-1)}><ChevronLeft size={18} /></button>
        <button className="icon-button" aria-label="Następny miesiąc" onClick={() => nextMonth(1)}><ChevronRight size={18} /></button></div>}>
      <div className="calendar">{dayNames.map(name => <span className="calendar-label" key={name}>{name}</span>)}
        {Array.from({ length: 42 }, (_, index) => {
          const key = dayOffset(first, index);
          const count = monthly.filter(item => dateKey(item.started_at, timezone) === key).length;
          return <button key={key} className={`calendar-day ${key === day ? "selected" : ""} ${count ? "trained" : ""}`}
            disabled={!key.startsWith(month)} aria-label={`${key}, treningi: ${count}`} onClick={() => selectDay(day === key ? "" : key)}>{Number(key.slice(-2))}{count > 0 && <span />}</button>;
        })}
      </div>
    </Panel>}
    <Panel title={day && mode === "calendar" ? dateLabel(day, "UTC") : "Ukończone treningi"}>
      {filtered.length ? <ul className="clean-list">{filtered.map(workout => {
        const score = data.stats.scores[workout.id];
        return <li key={workout.id}><button className="list-row row-button" onClick={() => open(workout.id)}>
          <span className="tile-icon mint"><Dumbbell size={19} /></span>
          <span><strong>{workout.name}</strong><small>{dateLabel(workout.started_at, timezone)}{score ? ` · ${duration(score.seconds)} · ${score.sets} serii` : ""}</small></span><ChevronRight size={17} />
        </button></li>;
      })}</ul> : <Empty title="Brak treningów w tym widoku">Tu zobaczysz ukończone treningi spełniające wybrane filtry.</Empty>}
    </Panel>
  </div>;
}

export function Summary({ workout, data, close, edit, remove, template }: {
  workout: Workout; data: Data; close: () => void; edit: () => void; remove: () => void; template: () => void;
}) {
  const score = data.stats.scores[workout.id];
  const count = workout.exercises.filter(item => !item.skipped && item.sets.some(set => set.done)).length;
  return <div className="stack">
    <button className="text-button back" onClick={close}><ArrowLeft size={17} /> Wróć do historii</button>
    <section className="hero summary-hero"><div className="hero-copy"><h1>{workout.name}</h1>
      <p>{dateLabel(workout.started_at, data.settings.timezone)} · Trening zaliczony. Ser zasłużony!</p></div>
      <div className="hero-art"><Mascot state={score?.records.length ? "record" : "proud"} accessory={data.settings.mascot} level={data.stats.level} /></div></section>
    <div className="metric-grid">
      <Panel><Clock3 size={20} /><strong>{duration(score?.seconds ?? 0)}</strong><span>Czas treningu</span></Panel>
      <Panel><Dumbbell size={20} /><strong>{count} / {score?.sets ?? 0}</strong><span>Ćwiczenia / serie</span></Panel>
      <Panel><Trophy size={20} /><strong>+{score?.xp ?? 0} XP</strong><span>Punkty za trening</span></Panel>
      <Panel><Dumbbell size={20} /><strong>{number.format(score?.volume ?? 0)} kg</strong><span>Objętość</span></Panel>
    </div>
    <Panel title="Wyniki"><p>Cel tygodniowy: {data.stats.week_count} z {data.stats.week_goal}.</p>
      {score?.records.map(record => <p className="notice positive" key={record.exercise_id + record.measure}><Trophy size={17} /> Rekord: {record.name} · {formatValues(record.result, record.measure)}</p>)}
      {data.stats.suggestions.filter(item => item.kind === "increase" && workout.exercises.some(exercise => exercise.exercise_id === item.exercise_id))
        .map(item => <p className="notice positive" key={item.exercise_id}>Gotowe do progresji: {item.name}</p>)}
      {workout.mood && <p>Samopoczucie: {{ great: "Świetnie", good: "Dobrze", tired: "Zmęczenie" }[workout.mood]}</p>}
      {workout.notes && <p className="note-text">{workout.notes}</p>}
      <div className="stack record-details">{workout.exercises.map(exercise => <details className="subpanel" key={exercise.id}>
        <summary>{exercise.name} {exercise.skipped && " · pominięte"}</summary>
        <ul className="clean-list">{exercise.sets.map((set, index) => <li key={set.id} className="list-row">
          <span>Seria {index + 1}{set.warmup ? " · rozgrzewka" : ""}</span><strong>{formatValues(set.actual, exercise.measure)}</strong>
          <small>{set.done ? "Wykonana" : "Niewykonana"}</small></li>)}</ul>
        <p>Trudność: {exercise.difficulty ? { easy: "Łatwo", optimal: "Optymalnie", hard: "Ciężko", too_hard: "Za ciężko" }[exercise.difficulty] : "Bez oceny"}{exercise.pain ? " · ból lub dyskomfort" : ""}</p>
        {exercise.notes && <p className="note-text">{exercise.notes}</p>}
      </details>)}</div>
    </Panel>
    <div className="chips"><button className="button secondary" onClick={edit}>Edytuj trening</button>
      <button className="button secondary" onClick={template}>Utwórz szablon</button>
      <button className="text-button danger" onClick={remove}>Usuń trening</button></div>
  </div>;
}
