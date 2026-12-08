import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Check, CircleAlert, Clock3, Dumbbell, Flag, Plus, RotateCcw, Save, Timer, X } from "lucide-react";
import { fields, formatValues, labels, measures, newId } from "./format";
import type { Accessory, Data, Difficulty, Exercise, Workout, WorkoutExercise, WorkoutSet } from "./types";
import { Empty, ExercisePicker, Mascot, Numeric, OrderControls, Panel, moveItem } from "./ui";

const difficulties: [Difficulty, string][] = [["easy", "Łatwo"], ["optimal", "Optymalnie"], ["hard", "Ciężko"], ["too_hard", "Za ciężko"]];
const defaultValue = (measure: keyof WorkoutSet["actual"]) => measure === "reps" ? 1 : 0;

export function WorkoutStart({ data, active, begin, resume, manage }: {
  data: Data; active?: Workout; begin: (source?: { template_id?: string; repeat_id?: string }) => void;
  resume: () => void; manage: () => void;
}) {
  const last = data.workouts.find(item => item.status === "completed");
  return <div className="stack"><div className="page-intro"><h1>Trening</h1><p>Wybierz plan na dzisiaj.</p></div>
    {active ? <Panel title="Trening w toku"><div className="split"><strong>{active.name}</strong><button className="button primary" onClick={resume}>Wznów trening</button></div></Panel> :
      <div className="two-columns">
        <Panel title="Nowy trening"><div className="stack">
          <button className="button primary" onClick={() => begin()}><Plus size={19} /> Pusty trening</button>
          {last && <button className="button secondary" onClick={() => begin({ repeat_id: last.id })}><RotateCcw size={17} /> Powtórz: {last.name}</button>}
        </div></Panel>
        <Panel title="Szablony" action={<button className="text-button" onClick={manage}>Zarządzaj</button>}>
          {data.templates.length ? <ul className="clean-list">{data.templates.map(item => <li key={item.id}>
            <button className="list-row row-button" onClick={() => begin({ template_id: item.id })}>
              <span className="tile-icon mint"><Dumbbell size={18} /></span><span><strong>{item.name}</strong><small>Ćwiczenia: {item.items.length}</small></span><Plus size={18} />
            </button></li>)}</ul> : <Empty title="Nie masz jeszcze szablonów">Ułóż własny plan i wykorzystaj go przy następnym treningu.</Empty>}
        </Panel>
      </div>}
  </div>;
}

function Rest({ until, change }: { until: string | null; change: (until: string | null) => void }) {
  const [stamp, setStamp] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    const interval = setInterval(() => setStamp(Date.now()), 250);
    return () => clearInterval(interval);
  }, [until]);
  if (!until) return null;
  const seconds = Math.max(0, Math.ceil((Date.parse(until) - stamp) / 1000));
  return <div className="rest-bar">
    <Timer size={21} /><div><strong>{seconds ? "Odpoczynek" : "Czas na kolejną serię"}</strong>{seconds > 0 && <span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>}</div>
    <button className="button secondary small" onClick={() => change(new Date(Math.max(Date.now(), Date.parse(until)) + 15000).toISOString())}>+15 s</button>
    <button className="icon-button" aria-label="Zatrzymaj odpoczynek" onClick={() => change(null)}><X size={20} /></button>
  </div>;
}

export function Editor({ workout, exercises, edit, add, exit, finished, cancel, saveStatus, busy, level, accessory, manual = false }: {
  workout: Workout; exercises: Exercise[]; edit: (recipe: (current: Workout) => Workout) => void;
  add: (exercise: Exercise) => void; exit: () => void; finished: () => void; cancel?: () => void;
  saveStatus: string; busy: boolean; level: number; accessory: Accessory; manual?: boolean;
}) {
  const [invalid, setInvalid] = useState("");
  const active = workout.status === "in_progress";
  const setExercise = (id: string, change: (item: WorkoutExercise) => WorkoutExercise) =>
    edit(current => ({ ...current, exercises: current.exercises.map(item => item.id === id ? change(item) : item) }));

  const toggleDone = (exercise: WorkoutExercise, item: WorkoutSet) => {
    if (!item.done && fields[exercise.measure].some(field => item.actual[field] === null)) {
      setInvalid("Uzupełnij wynik serii, aby ją zaliczyć.");
      return;
    }
    setInvalid("");
    edit(current => ({
      ...current,
      rest_until: active && !item.done && !exercise.skipped && exercise.parameters.rest
        ? new Date(Date.now() + exercise.parameters.rest * 1000).toISOString() : current.rest_until,
      exercises: current.exercises.map(entry => entry.id === exercise.id ? {
        ...entry, sets: entry.sets.map(row => row.id === item.id ? { ...row, done: !row.done } : row),
      } : entry),
    }));
  };

  return <div className="stack editor">
    <div className="split"><button className="text-button" onClick={exit}><ArrowLeft size={17} /> Wróć</button>
      <span className="save-status" role="status"><Save size={15} />{saveStatus}</span></div>
    <div className="page-intro"><h1>{manual ? "Dodaj trening" : active ? "Trening w toku" : "Edytuj trening"}</h1></div>
    <Panel>
      <div className="form-grid">
        <label>Nazwa treningu<input value={workout.name} maxLength={100} onChange={event => {
          const name = event.target.value;
          if (name.trim()) edit(item => ({ ...item, name }));
        }} /></label>
        {!active && <><label>Rozpoczęcie<input type="datetime-local" value={localDate(workout.started_at)} required onChange={event => {
          if (!event.target.value) return;
          const started_at = new Date(event.target.value).toISOString();
          edit(item => ({ ...item, started_at, ended_at: item.ended_at && item.ended_at < started_at ? started_at : item.ended_at }));
        }} /></label>
          <label>Zakończenie<input type="datetime-local" value={localDate(workout.ended_at)} min={localDate(workout.started_at)} required onChange={event => {
            if (!event.target.value) return;
            const ended_at = new Date(event.target.value).toISOString();
            if (ended_at >= workout.started_at) edit(item => ({ ...item, ended_at }));
          }} /></label></>}
      </div>
    </Panel>
    {active && <Rest until={workout.rest_until} change={rest_until => edit(item => ({ ...item, rest_until }))} />}
    {invalid && <div className="notice" role="alert">{invalid}</div>}
    {!workout.exercises.length && <Panel><Empty title="Dodaj pierwsze ćwiczenie">Wybierz ćwiczenie z katalogu poniżej.</Empty></Panel>}
    {workout.exercises.map((exercise, index) => {
      const fieldNames = fields[exercise.measure];
      const addSet = () => setExercise(exercise.id, item => {
        if (item.sets.length >= 60) return item;
        const values = item.sets.at(-1)?.actual ?? {
          weight: item.parameters.weight, reps: item.parameters.reps_min,
          seconds: item.parameters.seconds, meters: item.parameters.meters,
        };
        return { ...item, sets: [...item.sets, { id: newId(), planned: { ...values }, actual: { ...values }, done: false, warmup: false }] };
      });
      const updateSet = (id: string, patch: (item: WorkoutSet) => WorkoutSet) =>
        setExercise(exercise.id, entry => ({ ...entry, sets: entry.sets.map(item => item.id === id ? patch(item) : item) }));
      return <Panel className={exercise.skipped ? "exercise-panel skipped" : "exercise-panel"} key={exercise.id}>
        <div className="split exercise-heading">
          <div className="inline"><span className="tile-icon mint"><Dumbbell size={19} /></span>
            <div><h2>{exercise.name}</h2><p>{exercise.muscle} · {measures[exercise.measure]}</p></div></div>
          <OrderControls name={exercise.name} index={index} total={workout.exercises.length}
            move={offset => edit(item => ({ ...item, exercises: moveItem(item.exercises, index, offset) }))}
            remove={() => edit(item => ({ ...item, exercises: item.exercises.filter(entry => entry.id !== exercise.id) }))} />
        </div>
        {exercise.previous && <div className="last-values"><Clock3 size={15} />Poprzednio: {formatValues(exercise.previous, exercise.measure)}</div>}
        {exercise.suggestion && <div className={exercise.suggestion === "pain" ? "notice" : "notice positive"}>
          {exercise.suggestion === "pain" ? <CircleAlert size={17} /> : exercise.suggestion === "increase" ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
          <span>{exercise.suggestion === "pain" ? "Ostatnio zgłoszono ból. Nie zwiększaj obciążenia przy dyskomforcie." :
            exercise.suggestion === "increase" ? "Możesz spróbować progresji." : "Rozważ zmniejszenie trudności."}</span>
          {exercise.suggestion !== "pain" && <button className="text-button" onClick={() => setExercise(exercise.id, item => {
            const field = fieldNames[0];
            const key = exercise.measure === "distance" ? "meters" : field;
            const sign = item.suggestion === "increase" ? 1 : -1;
            return { ...item, suggestion: null, sets: item.sets.map(row => {
              if (row.done || row.warmup) return row;
              const amount = sign * item.parameters.step;
              const value = Math.max(defaultValue(key), (row.actual[key] ?? 0) + amount);
              const rounded = key === "reps" ? Math.round(value) : Math.round(value * 1000) / 1000;
              return { ...row, actual: { ...row.actual, [key]: rounded } };
            }) };
          })}>Zastosuj</button>}
        </div>}
        {exercise.skipped ? <button className="button secondary" onClick={() => setExercise(exercise.id, item => ({ ...item, skipped: false }))}>Przywróć ćwiczenie</button> :
          <>
            <div className="set-grid" style={{ "--fields": fieldNames.length } as React.CSSProperties}>
              <div className="set-row table-head"><span>Seria</span>{fieldNames.map(field => <span key={field}>{labels[field]}</span>)}<span>OK</span><span /></div>
              {exercise.sets.map((item, index) => <div key={item.id} className={`set-row ${item.done ? "checked" : ""}`}>
                <button className={`set-index ${item.warmup ? "warm" : ""}`} onClick={() => updateSet(item.id, row => ({ ...row, warmup: !row.warmup }))}
                  aria-pressed={item.warmup} aria-label={`Rozgrzewka, seria ${index + 1}`}>{item.warmup ? "R" : index + 1}</button>
                {fieldNames.map(field => <Numeric key={field} value={item.actual[field]} label={`${labels[field]}, seria ${index + 1}`} integer={field === "reps"}
                  max={field === "reps" ? 1000 : 1000000}
                  onChange={value => updateSet(item.id, row => ({ ...row, done: row.done && value !== null, actual: { ...row.actual, [field]: value } }))} />)}
                <button className={`set-check ${item.done ? "done" : ""}`} onClick={() => toggleDone(exercise, item)}
                  aria-pressed={item.done} aria-label={`Wykonana seria ${index + 1}`}><Check size={17} /></button>
                <button className="icon-button" onClick={() => setExercise(exercise.id, entry => ({ ...entry, sets: entry.sets.filter(row => row.id !== item.id) }))}
                  aria-label={`Usuń serię ${index + 1}`}><X size={16} /></button>
              </div>)}
            </div>
            <div className="split set-actions"><button className="text-button" onClick={addSet} disabled={exercise.sets.length >= 60}><Plus size={17} /> Dodaj serię</button>
              <button className="text-button muted" onClick={() => setExercise(exercise.id, item => ({ ...item, skipped: true }))}>Pomiń ćwiczenie</button></div>
            <details className="rating"><summary>Trudność i notatki</summary><div className="stack">
              <div className="chips">{difficulties.map(([key, title]) => <button key={key} className={exercise.difficulty === key ? "chip selected" : "chip"}
                onClick={() => setExercise(exercise.id, item => ({ ...item, difficulty: item.difficulty === key ? null : key }))}>{title}</button>)}</div>
              <label className="check-label"><input type="checkbox" checked={exercise.pain} onChange={event => setExercise(exercise.id, item => ({ ...item, pain: event.target.checked }))} /> Ból lub dyskomfort</label>
              <label>Notatki ćwiczenia<textarea value={exercise.notes} maxLength={2000}
                onChange={event => setExercise(exercise.id, item => ({ ...item, notes: event.target.value }))} /></label>
            </div></details>
          </>}
      </Panel>;
    })}
    <Panel title="Ćwiczenia"><ExercisePicker exercises={exercises} add={add} /></Panel>
    <Panel title="Samopoczucie i notatki"><div className="form-grid">
      <label>Samopoczucie<select value={workout.mood ?? ""} onChange={event => edit(item => ({ ...item, mood: (event.target.value || null) as Workout["mood"] }))}>
        <option value="">Wybierz</option><option value="great">Świetnie</option><option value="good">Dobrze</option><option value="tired">Zmęczenie</option></select></label>
      <label>Notatki treningu<textarea value={workout.notes} maxLength={4000} onChange={event => edit(item => ({ ...item, notes: event.target.value }))} /></label>
    </div></Panel>
    <div className="finish-bar">
      {active && <Mascot state={workout.rest_until && Date.parse(workout.rest_until) > Date.now() ? "rest" : "work"} level={level} accessory={accessory} />}
      {active && cancel && <button className="text-button muted" onClick={cancel}>Anuluj trening</button>}
      <button className="button primary" onClick={finished} disabled={busy}><Flag size={18} />{active ? "Zakończ trening" : manual ? "Zapisz trening" : "Gotowe"}</button>
    </div>
  </div>;
}

function localDate(value: string | null) {
  if (!value) return "";
  const time = new Date(value);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
