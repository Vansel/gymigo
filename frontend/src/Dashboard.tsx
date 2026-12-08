import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, CircleAlert, Dumbbell, Flame, Heart, Play, Sparkles, Target, Trophy } from "lucide-react";
import { dateLabel, dayNames, dayOffset, duration, number } from "./format";
import type { Data, View, Workout } from "./types";
import { Empty, Mascot, Panel } from "./ui";

export default function Dashboard({ data, active, go, open, summary, openEvolution }: {
  data: Data; active?: Workout; go: (view: View) => void; open: (id: string) => void; summary: (id: string) => void; openEvolution: () => void;
}) {
  const { stats, settings } = data;
  const [pet, setPet] = useState(0);
  useEffect(() => {
    if (!pet) return;
    const timeout = window.setTimeout(() => setPet(0), 1600);
    return () => window.clearTimeout(timeout);
  }, [pet]);
  const last = data.workouts.find(item => item.status === "completed");
  const score = last ? stats.scores[last.id] : undefined;
  const today = stats.today;
  const paused = settings.pause_from && settings.pause_until && Date.now() >= Date.parse(settings.pause_from) && Date.now() <= Date.parse(settings.pause_until);
  const weekday = (new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7;
  const recovery = paused || stats.week_count >= stats.week_goal || stats.week_days[weekday] > 0
    || (settings.days.length > 0 && !settings.days.includes(weekday));
  const rating = stats.next_xp === null ? 100 : Math.round((stats.xp - stats.rank_floor) * 100 / (stats.next_xp - stats.rank_floor));
  const labels = { increase: "Gotowe do progresji", decrease: "Rozważ lżejszą serię", pain: "Zgłoszony dyskomfort" };

  return <div className="dashboard stack">
    <div className="page-intro split">
      <h1>Twój Gymigo</h1>
      <span className="date-chip"><CalendarDays size={16} />{dateLabel(today, "UTC", { weekday: "long", day: "numeric", month: "long" })}</span>
    </div>

    <section className="companion" aria-label="Poziom i postęp Gymigo">
      <div className="companion-scene">
        <div className="companion-orbit" aria-hidden="true" />
        <button type="button" className="companion-pet" onClick={() => setPet(value => value + 1)}
          aria-label="Pogłaszcz Gymigo">
          {pet > 0 && <Heart key={pet} className="companion-heart" size={30} fill="currentColor" aria-hidden="true" />}
          <Mascot state={pet ? "proud" : active ? "work" : recovery ? "rest" : "ready"} accessory={settings.mascot} level={stats.level} />
        </button>
        <span className="companion-mood" role="status">{pet ? "Gymigo się cieszy!" : active ? "Kibicuje Ci w treningu" : recovery ? "Odpoczywa" : "Gotowy do treningu"}</span>
      </div>
      <div className="companion-level">
        <div className="companion-level-label"><Sparkles size={17} /> Poziom {stats.level}</div>
        <h2>{stats.rank}</h2>
        <div className="companion-xp">
          <div className="split"><strong>{number.format(stats.xp)} XP</strong>
            <span>{stats.next_xp === null ? "Najwyższy poziom" : `Do awansu: ${number.format(stats.next_xp - stats.xp)} XP`}</span></div>
          <div className="progress-track" role="progressbar" aria-label="Postęp poziomu" aria-valuenow={rating}>
            <div className="progress-fill purple" style={{ width: `${rating}%` }} />
          </div>
        </div>
        <div className="chips companion-actions">
          <button className="button companion-train" onClick={() => active ? open(active.id) : go("workout")}>
            {active ? <Play size={18} /> : <Dumbbell size={19} />}
            {active ? "Wznów trening" : "Rozpocznij trening"}<ArrowRight size={17} />
          </button>
          <button className="text-button companion-evolution" onClick={openEvolution}>Zobacz ewolucje <ChevronRight size={17} /></button>
        </div>
      </div>
    </section>

    <div className="dashboard-grid">
      <Panel className="week-panel" title="Cel tygodniowy" action={<span className="tile-icon mint"><Target size={20} /></span>}>
        <div className="goal-number"><strong>{stats.week_count}<span> / {stats.week_goal}</span></strong><span>treningów</span></div>
        <div className="progress-track" role="progressbar" aria-label="Cel tygodniowy" aria-valuenow={Math.min(stats.week_count, stats.week_goal)} aria-valuemax={stats.week_goal}>
          <div className="progress-fill green" style={{ width: `${Math.min(100, stats.week_count * 100 / stats.week_goal)}%` }} />
        </div>
        <div className="week-days">{stats.week_days.map((count, index) => {
          const day = dayOffset(stats.week_start, index);
          return <div className={day === today ? "week-day today" : "week-day"} key={day}>
            <span>{dayNames[index]}</span>
            <span className={count ? "day-circle done" : "day-circle"} aria-label={`${dayNames[index]}: ${count} treningów`}>{count ? <Check size={17} strokeWidth={2.8} /> : Number(day.slice(-2))}</span>
          </div>;
        })}</div>
      </Panel>

      <Panel className="mini-stat streak-card">
        <div className="tile-icon flame"><Flame size={23} /></div>
        <div><h2>Seria regularności</h2><strong>{stats.streak} <small>{stats.streak === 1 ? "tydzień" : stats.streak >= 2 && stats.streak <= 4 ? "tygodnie" : "tygodni"}</small></strong></div>
      </Panel>

      <Panel title="Ostatni trening" action={<button className="text-button" onClick={() => go("history")}>Historia <ChevronRight size={17} /></button>}>
        {last ? <button className="list-row row-button" onClick={() => summary(last.id)}>
          <span className="tile-icon mint"><Dumbbell size={20} /></span>
          <span><strong>{last.name}</strong><small>{dateLabel(last.started_at, settings.timezone)}{score ? ` · ${duration(score.seconds)} · ${score.sets} serii` : ""}</small></span><ChevronRight size={18} />
        </button> : <Empty title="Tu pojawi się Twój trening">Zapisz pierwszy trening i zacznij budować swoją serię.</Empty>}
      </Panel>
      <Panel title="Progres ćwiczeń" action={<button className="text-button" onClick={() => go("progress")}>Zobacz <ChevronRight size={17} /></button>}>
        {stats.suggestions.length ? <ul className="clean-list">{stats.suggestions.slice(0, 3).map(item =>
          <li className="list-row" key={item.exercise_id + item.kind}>
            <span className="tile-icon lavender">{item.kind === "increase" ? <ArrowUpRight size={19} /> : item.kind === "decrease" ? <ArrowDownRight size={19} /> : <CircleAlert size={19} />}</span>
            <span><strong>{item.name}</strong><small>{labels[item.kind]}</small></span>
          </li>)}</ul> : <Empty title="Małe kroki, duże zmiany">Oceń trudność ćwiczeń, aby otrzymać sugestie.</Empty>}
      </Panel>
    </div>
    {stats.week_count >= stats.week_goal && <div className="notice positive"><Trophy size={20} /> Cel tygodniowy osiągnięty. Czas na zasłużoną regenerację!</div>}
  </div>;
}
