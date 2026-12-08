import { useId, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Dumbbell, Plus, X } from "lucide-react";
import { defaults, exerciseName, measures, number, parameters } from "./format";
import type { Accessory, Exercise, Measure, Parameters, TemplateItem } from "./types";

export function Logo() {
  return <span className="brand"><span className="brand-mark"><Dumbbell size={19} strokeWidth={2.6} /></span>gymigo<span className="brand-dot">.</span></span>;
}

export function Avatar({ name, small = false }: { name: string; small?: boolean }) {
  return <span aria-hidden="true" className={`avatar ${name === "Rafał" ? "avatar-plum" : ""} ${small ? "avatar-small" : ""}`}>{name[0]}</span>;
}

export function Mascot({ state = "ready", accessory = "", level = 1 }: {
  state?: "ready" | "work" | "rest" | "proud" | "record" | "welcome"; accessory?: Accessory; level?: number;
}) {
  const title = useId();
  const happy = state === "record" || state === "proud";
  const asleep = state === "rest";
  const shirts = ["", "", "#ede7f3", "#9d81bd", "#7d648e", "#6a526e", "#89649d", "#513954"];
  const shirt = shirts[level - 1];
  const rankColors = ["#fff1c9", "#f7d99b", "#f3d9ee", "#d9c6f4", "#feb591", "#efa6bc", "#ffd987", "#c5a5f4"];
  const headband = accessory === "gold" ? "#f6c453" : accessory === "royal" ? "#b39cec"
    : accessory === "sport" ? "#b4e1b8" : rankColors[level - 1];
  const titleText = asleep ? "podczas odpoczynku" : happy ? "świętujący trening" : "w sportowej opasce";
  return <svg className={`mascot mascot-${state}`} role="img" aria-labelledby={title} viewBox="0 0 310 235" fill="none">
    <title id={title}>Gymigo, szary szczurek {titleText}</title>
    <ellipse cx="153" cy="214" rx="103" ry="12" fill="#7E354F" opacity=".15" />
    <g className="mascot-sparkles" stroke="#82465D" strokeWidth="2.5" strokeLinecap="round" opacity=".52">
      <path d="M37 78v19m-9-9h19m209-36v21m-10-10h21M281 137v13m-6-7h13" />
      {happy && <path d="m27 134 8 7m22-95 4 9m200 45 9-6m-65-63 2 9" />}
    </g>
    {asleep && <g className="mascot-dream" aria-hidden="true" fill="#6F4A8B">
      <text x="226" y="52" fontSize="16" fontWeight="700">z</text>
      <text x="245" y="41" fontSize="21" fontWeight="700">z</text>
      <text x="267" y="25" fontSize="25" fontWeight="700">z</text>
    </g>}
    <g className="mascot-body" stroke="#392E42" strokeWidth="4.3" strokeLinecap="round" strokeLinejoin="round">
      <g className="mascot-tail"><path d="M183 190c50 33 101 10 101-26 0-19-20-24-28-13" stroke="#8D455E" strokeWidth="13" />
      <path d="M183 187c49 33 100 8 100-23 0-17-18-22-25-13" stroke="#E991A7" strokeWidth="7" /></g>
      <path d="M104 207c-35 15-48 4-36-8 13-13 25-12 40-12m69 3c21-3 40 4 41 16 1 11-27 12-47 4" fill="#DC9AAA" />
      <path d={level >= 5 ? "M80 175c-8-44 24-74 66-74 46 0 77 30 68 64-5 30-42 45-68 45-40 0-59-11-66-35Z" : "M86 175c-8-44 19-69 60-69 43 0 72 26 63 60-5 30-34 45-63 45-33 0-53-11-60-36Z"} fill="#A498AE" />
      <path d="M103 182c0-20 17-37 40-37s41 16 41 36c0 16-20 23-39 23-20 0-42-7-42-22Z" fill="#C5B9CF" stroke="none" />
      {shirt && <path d="M110 137q35 16 70 0l11 57q-43 21-90-1Z" fill={shirt} strokeWidth="3" />}
      {level >= 5 && <path d="M99 181q45 13 93 0l-2 12q-48 12-89 0Z" fill="#523b56" strokeWidth="3" />}
      {level === 5 && <rect x="137" y="185" width="17" height="13" rx="3" fill="#eece87" strokeWidth="2.5" />}
      {level === 7 && <path d="M130 155l16 20 16-20m-16 20v5" stroke="#f5d274" strokeWidth="5" />}
      {level === 7 && <circle cx="146" cy="188" r="10" fill="#ffda77" strokeWidth="3" />}
      <g className="mascot-ears"><path d="M114 57C96 17 58 26 55 54c-3 20 9 32 26 36m100-36c14-35 48-38 59-15 9 19-5 41-24 47" fill="#A498AE" />
      <path d="M94 61C87 40 70 40 69 55c0 10 6 16 18 20m108-10c7-21 25-28 31-17 5 10-3 18-17 24" fill="#F2A8BD" strokeWidth="3" /></g>
      <path d="M74 107c0-45 33-73 71-73 39 0 71 26 76 63 6 43-34 62-75 62-39 0-75-14-72-52Z" fill="#B5A9C0" />
      <path d="M78 77c32-18 104-20 136-1l6 18c-36-18-106-17-146 1Z" fill={headband} />
      <path d="M136 66h18m-15 8h12" stroke={accessory === "sport" ? "#398A6C" : "#D07677"} strokeWidth="2.5" />
      {(accessory === "royal" || level === 8) && <path d="m124 47-3-18 14 9 10-14 10 14 13-9-4 18Z" fill="#FFC868" />}
      <path d="M102 129c10-15 29-20 43-16 17-4 37 2 46 15 7 11-16 22-44 22s-52-10-45-21Z" fill="#DBCDD9" stroke="none" />
      {asleep || happy ? <path d="M102 107q8 8 16 0m55 0q8 8 16 0" fill="none" /> : <g className="mascot-eyes">
        <ellipse cx="111" cy="107" rx="6" ry="8" fill="#392E42" stroke="none" />
        <ellipse cx="181" cy="107" rx="6" ry="8" fill="#392E42" stroke="none" />
        <circle cx="113" cy="104" r="2" fill="white" stroke="none" /><circle cx="183" cy="104" r="2" fill="white" stroke="none" />
      </g>}
      <path d="M136 121q10-8 20 0l-10 8Z" fill="#EB94AC" strokeWidth="3" />
      <path d={asleep ? "M145 129v5m-4 1h8" : "M146 129v4q-7 12-15 3m15-3q7 12 15 3"} strokeWidth="2.8" />
      <path d="M90 123l-17-4m17 12-16 2m128-10 16-4m-16 12 16 2" strokeWidth="2.5" />
      {asleep ? <path d="M75 186q72-38 143-2l-1 14q-73-14-141 1Z" fill="#B6A1E2" /> : <>
        <path d="m74 168 139 2" stroke="#5B486A" strokeWidth="12" />
        <path d="m75 165 136 2" stroke="#E5CADB" strokeWidth="3" />
        <rect x="48" y="146" width="17" height="43" rx="7" fill="#695572" />
        <rect x="62" y="139" width="15" height="55" rx="7" fill="#927CA4" />
        <rect x="213" y="142" width="15" height="55" rx="7" fill="#927CA4" />
        <rect x="225" y="149" width="17" height="43" rx="7" fill="#695572" />
        <path d="M102 178c-19 4-24-10-17-18 8-7 20-5 24 6 2 5-1 10-7 12Zm84 0c19 4 24-10 17-18-8-7-20-5-24 6-2 5 1 10 7 12Z" fill="#B5A9C0" />
      </>}
    </g>
  </svg>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><span className="empty-icon"><Dumbbell size={22} /></span><strong>{title}</strong>{children && <p>{children}</p>}{action}</div>;
}

export function Panel({ children, title, action, className = "" }: {
  children: ReactNode; title?: string; action?: ReactNode; className?: string;
}) {
  return <section className={`panel ${className}`}>{title && <div className="panel-title"><h2>{title}</h2>{action}</div>}{children}</section>;
}

export function Numeric({ value, onChange, label, integer, min = 0, max = 1000000 }: {
  value: number | null; onChange: (value: number | null) => void; label: string;
  integer?: boolean; min?: number; max?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input type="text" inputMode={integer ? "numeric" : "decimal"} aria-label={label} placeholder="–"
    value={draft ?? (value === null ? "" : number.format(value))}
    onBlur={() => setDraft(null)}
    onChange={event => {
      const text = event.target.value;
      if (!(integer ? /^\d*$/ : /^\d*([.,]\d*)?$/).test(text)) return;
      const parsed = Number(text.replace(",", "."));
      if (text !== "" && (!Number.isFinite(parsed) || parsed > max)) return;
      setDraft(text);
      if (text === "") onChange(null);
      else if (parsed >= min) onChange(parsed);
    }} />;
}

export function ParameterFields({ value, onChange, measure }: {
  value: Parameters; onChange: (value: Parameters) => void; measure: Measure;
}) {
  const options: [keyof Parameters, string, boolean, boolean][] = [
    ["sets", "Serie", true, true],
    ["reps_min", "Min. powtórzeń", true, measure === "weight" || measure === "reps"],
    ["reps_max", "Maks. powtórzeń", true, measure === "weight" || measure === "reps"],
    ["weight", "Ciężar (kg)", false, measure === "weight"],
    ["seconds", "Czas (s)", false, measure === "time" || measure === "distance"],
    ["meters", "Dystans (m)", false, measure === "distance"],
    ["rest", "Odpoczynek (s)", true, true],
    ["step", "Krok progresji", false, true],
  ];
  return <div className="form-grid parameters">{options.filter(item => item[3]).map(([key, label, integer]) =>
    <label key={key}>{label}<Numeric value={value[key]} label={label} integer={integer}
      onChange={next => onChange({ ...value, [key]: next ?? defaults[key] })} /></label>)}</div>;
}

export function ExercisePicker({ exercises, add }: { exercises: Exercise[]; add: (exercise: Exercise) => void }) {
  const [key, setKey] = useState("");
  const exercise = exercises.find(item => item.id === key && !item.archived);
  return <div className="picker">
    <select aria-label="Wybierz ćwiczenie" value={key} onChange={event => setKey(event.target.value)}>
      <option value="">Wybierz ćwiczenie</option>
      {exercises.filter(item => !item.archived).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <button className="button secondary" type="button" disabled={!exercise} onClick={() => { if (exercise) { add(exercise); setKey(""); } }}><Plus size={18} /> Dodaj</button>
  </div>;
}

export function OrderControls({ index, total, move, remove, name }: {
  index: number; total: number; move: (offset: number) => void; remove: () => void; name: string;
}) {
  return <div className="inline icon-actions">
    <button type="button" className="icon-button" disabled={index === 0} onClick={() => move(-1)} aria-label={`Przesuń w górę: ${name}`}><ArrowUp size={16} /></button>
    <button type="button" className="icon-button" disabled={index === total - 1} onClick={() => move(1)} aria-label={`Przesuń w dół: ${name}`}><ArrowDown size={16} /></button>
    <button type="button" className="icon-button" onClick={remove} aria-label={`Usuń: ${name}`}><X size={17} /></button>
  </div>;
}

export function moveItem<T>(items: T[], index: number, offset: number) {
  const next = [...items];
  [next[index], next[index + offset]] = [next[index + offset], next[index]];
  return next;
}

export function TemplateItems({ items, setItems, exercises }: {
  items: TemplateItem[]; setItems: (items: TemplateItem[]) => void; exercises: Exercise[];
}) {
  return <div className="stack">
    {items.map((item, index) => {
      const name = exerciseName(exercises, item.exercise_id);
      const measure = exercises.find(entry => entry.id === item.exercise_id)?.measure ?? "weight";
      return <div className="subpanel" key={index}>
        <div className="split"><strong>{name}</strong><OrderControls index={index} total={items.length} name={name}
          move={offset => setItems(moveItem(items, index, offset))}
          remove={() => setItems(items.filter((_, n) => n !== index))} /></div>
        <details><summary>Parametry · {measures[measure]} <ChevronDown size={15} /></summary>
          <ParameterFields value={item.parameters} measure={measure} onChange={value =>
            setItems(items.map((entry, n) => n === index ? { ...entry, parameters: value } : entry))} />
        </details>
      </div>;
    })}
    <ExercisePicker exercises={exercises} add={exercise => setItems([...items, { exercise_id: exercise.id, parameters: parameters(exercise) }])} />
  </div>;
}
