import { useEffect, useRef, useState } from "react";
import { Activity, CalendarDays, Clock3, Dumbbell, Flame, Trophy } from "lucide-react";
import { dateLabel, duration, formatValues, number } from "./format";
import type { Data, TrendPoint } from "./types";
import { Empty, Mascot, Panel } from "./ui";

const ranks = [
  ["Baby Rat", 0], ["Rookie Rat", 150], ["Gym Rat", 500], ["Buff Rat", 1000],
  ["Iron Rat", 2000], ["Beast Rat", 3500], ["Titan Rat", 6000], ["Ratzilla", 10000],
] as const;

const metrics = {
  weight: "Ciężar (kg)", reps: "Powtórzenia", seconds: "Czas (s)", meters: "Dystans (m)", volume: "Objętość (kg)",
};

export default function Progress({ data, focusEvolution }: { data: Data; focusEvolution: boolean }) {
  const { stats } = data;
  const evolution = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusEvolution) evolution.current?.focus();
  }, [focusEvolution]);
  const [selected, select] = useState("");
  const [metric, setMetric] = useState<keyof typeof metrics | "">("");
  const current = stats.trends.find(item => item.exercise_id + item.measure === selected) ?? stats.trends[0];
  const keys = current?.measure === "weight" ? ["weight", "reps", "volume"] as const :
    current?.measure === "distance" ? ["meters", "seconds"] as const :
      current?.measure === "time" ? ["seconds"] as const : ["reps"] as const;
  const field = keys.find(key => key === metric) ?? keys[0];
  return <div className="stack">
    <div className="page-intro"><h1>Progres</h1><p>Zobacz, jak Twoja praca przekłada się na wyniki.</p></div>
    <div className="metric-grid">
      <Panel><CalendarDays size={22} /><strong>{stats.week_count} / {stats.month_count} / {stats.year_count}</strong><span>Tydzień / miesiąc / rok</span></Panel>
      <Panel><Flame size={22} /><strong>{stats.streak}</strong><span>Tygodnie regularności</span></Panel>
      <Panel><Clock3 size={22} /><strong>{duration(stats.total_seconds)}</strong><span>Łączny czas</span></Panel>
      <Panel><Dumbbell size={22} /><strong>{number.format(stats.total_sets)} / {number.format(stats.total_volume)} kg</strong><span>Serie / objętość</span></Panel>
    </div>
    <Panel title="Wyniki ćwiczeń">
      {current ? <>
        <div className="form-grid"><label>Ćwiczenie<select value={current.exercise_id + current.measure} onChange={event => { select(event.target.value); setMetric(""); }}>
          {stats.trends.map(item => <option key={item.exercise_id + item.measure} value={item.exercise_id + item.measure}>{item.name}</option>)}</select></label>
          <label>Pomiar<select value={field} onChange={event => setMetric(event.target.value as keyof typeof metrics)}>
            {keys.map(key => <option key={key} value={key}>{metrics[key]}</option>)}</select></label></div>
        <Chart points={current.points} field={field} />
        <p>Średnio {number.format(current.per_week)} razy w tygodniu.</p>
      </> : <Empty title="Brak wyników do wyświetlenia">Wykonaj pierwszą serię roboczą i zakończ trening.</Empty>}
    </Panel>
    <div className="two-columns">
      <Panel title="Rekordy osobiste">{stats.records.length ? <ul className="clean-list">{stats.records.map(item => <li className="list-row" key={item.exercise_id + item.measure}>
        <span className="tile-icon flame"><Trophy size={17} /></span><span><strong>{item.name}</strong><small>{dateLabel(item.date, "UTC")}</small></span><strong>{formatValues(item.result, item.measure)}</strong>
      </li>)}</ul> : <Empty title="Twój pierwszy rekord przed Tobą" />}</Panel>
      <Panel title="Grupy mięśniowe">{Object.keys(stats.muscles).length ? <ul className="clean-list">{Object.entries(stats.muscles).sort((a, b) => b[1] - a[1]).map(([name, count]) =>
        <li className="list-row" key={name}><span className="tile-icon mint"><Activity size={17} /></span><strong>{name}</strong><span>{count}</span></li>)}</ul> :
        <Empty title="Brak danych o grupach mięśniowych" />}</Panel>
    </div>
    <div ref={evolution} tabIndex={-1}><Panel title="Ewolucja Gymigo"><div className="ranks">{ranks.map(([rank, xp], index) =>
      <div key={rank} className={index + 1 === stats.level ? "rank-tile current" : "rank-tile"}>
        <Mascot level={index + 1} state={xp <= stats.xp ? "ready" : "work"} />
        <strong>{rank}</strong><small>{number.format(xp)} XP{xp > stats.xp ? " · Zablokowany" : ""}</small>
      </div>)}</div></Panel></div>
    <Panel title="Osiągnięcia"><div className="badges">{stats.badges.map(badge => <div key={badge.id} className={badge.unlocked ? "badge earned" : "badge"}>
      <span>{badge.emoji}</span><strong>{badge.name}</strong><small>{badge.description}</small><small>{badge.unlocked ? "Odblokowane" : "Zablokowane"}</small>
    </div>)}</div></Panel>
  </div>;
}

function Chart({ points, field }: { points: TrendPoint[]; field: keyof typeof metrics }) {
  const series = points.filter(item => item[field] !== null);
  const latest = series.slice(-30);
  if (!latest.length) return <Empty title="Brak wyników dla tego pomiaru" />;
  const ymax = Math.max(1, ...latest.map(item => item[field] ?? 0));
  const coords = latest.map((item, index) => [latest.length === 1 ? 300 : 40 + 530 * index / (latest.length - 1), 165 - 145 * (item[field] ?? 0) / ymax]);
  return <figure className="chart">
    <svg viewBox="0 0 600 184" role="img" aria-label={`Wykres: ${metrics[field]}`}>
      {[20, 68, 116, 165].map(y => <line key={y} x1="30" x2="575" y1={y} y2={y} className="chart-grid" />)}
      <text x="0" y="24">{number.format(ymax)}</text><text x="10" y="169">0</text>
      <polyline points={coords.map(point => point.join(",")).join(" ")} className="trend-line" />
      {coords.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={5} className="chart-point">
        <title>{latest[index].date}: {latest[index][field]}</title></circle>)}
    </svg>
    <figcaption className="split"><span>{dateLabel(latest[0].date, "UTC")}</span><span>{dateLabel(latest.at(-1)!.date, "UTC")}</span></figcaption>
    <details><summary>Historia pomiarów</summary><ul className="clean-list">{[...series].reverse().map((entry, index) =>
      <li className="list-row" key={index}><span>{dateLabel(entry.date, "UTC")}</span><strong>{number.format(entry[field] ?? 0)}</strong></li>)}</ul></details>
  </figure>;
}
