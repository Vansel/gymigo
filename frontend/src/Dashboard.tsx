import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, CircleAlert, Dumbbell, Flame, Play, Sparkles, Target, Trophy } from "lucide-react";
import { dateLabel, dayNames, dayOffset, duration, number } from "./format";
import type { Data, Profile, View, Workout } from "./types";
import { Empty, Mascot, Panel } from "./ui";

export default function Dashboard({ data, profile, active, go, open, summary }: {
  data: Data; profile: Profile; active?: Workout; go: (view: View) => void; open: (id: string) => void; summary: (id: string) => void;
}) {
  const { stats, settings } = data;
  const last = data.workouts.find(item => item.status === "completed");
  const score = last ? stats.scores[last.id] : undefined;
  const today = stats.today;
  const paused = settings.pause_from && settings.pause_until && Date.now() >= Date.parse(settings.pause_from) && Date.now() <= Date.parse(settings.pause_until);
  const rating = stats.next_xp === null ? 100 : Math.round((stats.xp - stats.rank_floor) * 100 / (stats.next_xp - stats.rank_floor));
  const labels = { increase: "Gotowe do progresji", decrease: "Rozważ lżejszą serię", pain: "Zgłoszony dyskomfort" };

  return <div className="dashboard stack">
    <div className="page-intro split">
      <div><h1>Cześć, {profile.id === "rafal" ? "Rafale" : "Aleksandro"}! <span className="wave">✦</span></h1>
        <p>Każdy trening to krok do przodu.</p></div>
      <span className="date-chip"><CalendarDays size={16} />{dateLabel(today, "UTC", { weekday: "long", day: "numeric", month: "long" })}</span>
    </div>

    <section className="hero">
      <div className="hero-copy">
        <h2>{active ? "Wracamy do gry?" : paused ? "Czas na regenerację." : "Gotowi na trening?"}</h2>
        <p>{active ? "Twój trening jest zapisany. Dokończ go, kiedy chcesz." : paused
          ? "Nawet Ratzilla czasami odpoczywa." : "Ser sam się nie podniesie! Gymigo czeka na Ciebie na sali."}</p>
        <button className="button hero-button" onClick={() => active ? open(active.id) : go("workout")}>
          {active ? <Play size={18} /> : <Dumbbell size={19} />}
          {active ? "Wznów trening" : "Rozpocznij trening"}<ArrowRight size={17} />
        </button>
      </div>
      <div className="hero-art"><div className="hero-ring ring-one" /><div className="hero-ring ring-two" />
        <Mascot state={paused ? "rest" : active ? "work" : "ready"} accessory={settings.mascot} level={stats.level} /></div>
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

      <div className="dashboard-side">
        <Panel className="mini-stat">
          <div className="tile-icon flame"><Flame size={23} /></div>
          <div><h2>Seria regularności</h2><strong>{stats.streak} <small>{stats.streak === 1 ? "tydzień" : stats.streak >= 2 && stats.streak <= 4 ? "tygodnie" : "tygodni"}</small></strong></div>
        </Panel>
        <Panel className="mini-stat rank-card">
          <div className="tile-icon lavender"><Sparkles size={22} /></div>
          <div><h2>Poziom {stats.level} · {stats.rank}</h2><strong>{number.format(stats.xp)} <small>XP</small></strong>
            <div className="progress-track" role="progressbar" aria-label="Postęp poziomu" aria-valuenow={rating}>
              <div className="progress-fill purple" style={{ width: `${rating}%` }} />
            </div>
          </div>
        </Panel>
      </div>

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
