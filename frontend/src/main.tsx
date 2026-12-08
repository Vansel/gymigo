import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, CalendarDays, ChevronDown, CircleUserRound, Dumbbell, Home, LogOut, Moon, Sun, WifiOff } from "lucide-react";
import Dashboard from "./Dashboard";
import { Editor, WorkoutStart } from "./WorkoutView";
import { History, Summary } from "./History";
import Progress from "./Progress";
import ProfileView, { type ProfileTab } from "./ProfileView";
import { ApiError, client, read, write } from "./api";
import { newId, parameters, workoutsWithPending } from "./format";
import { useWorkoutSync } from "./sync";
import type { Data, Exercise, Profile, View, Workout, WorkoutExercise } from "./types";
import { Avatar, Logo, Mascot } from "./ui";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/outfit";
import "./style.css";

interface Session { profile: Profile; token: string }
const navigation = [
  ["home", "Start", Home], ["workout", "Trening", Dumbbell], ["history", "Historia", CalendarDays],
  ["progress", "Progres", Activity], ["profile", "Profil", CircleUserRound],
] as const;
const fallbackProfiles = [{ id: "aleksandra", name: "Aleksandra", locked: false }, { id: "rafal", name: "Rafał", locked: false }];

function App() {
  const [session, setSession] = useState<Session | null>(() => read("session", null));
  const [theme, setTheme] = useState<string>(() => read("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  useEffect(() => { document.documentElement.dataset.theme = theme; write("theme", theme); }, [theme]);
  const toggleTheme = () => setTheme(value => value === "dark" ? "light" : "dark");
  const save = useCallback((next: Session | null) => {
    setSession(next);
    write("session", next);
  }, []);
  const logout = useCallback(() => save(null), [save]);
  return session
    ? <Workspace key={session.profile.id} session={session} toggleTheme={toggleTheme} theme={theme}
      logout={logout} replaceToken={token => save({ ...session, token })} />
    : <Login onLogin={save} theme={theme} toggleTheme={toggleTheme} />;
}

function Login({ onLogin, theme, toggleTheme }: { onLogin: (session: Session) => void; theme: string; toggleTheme: () => void }) {
  const [profiles, setProfiles] = useState<Profile[]>(fallbackProfiles);
  const [selection, select] = useState<Profile | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    client().request<Profile[]>("/profiles").then(data => { if (alive) setProfiles(data); })
      .catch(() => { if (alive) setError("Nie udało się połączyć z Gymigo. Spróbuj ponownie."); });
    return () => { alive = false; };
  }, []);
  const login = async (profile: Profile, code: string) => {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const { token } = await client().request<{ token: string }>("/session/" + profile.id, "POST", { pin: code });
      onLogin({ profile, token });
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) select(profile);
      setError(reason instanceof ApiError && reason.status === 401 && !code ? "" : errorMessage(reason));
    } finally { setBusy(false); }
  };
  return <main className="login-page">
    <div className="login-layout">
      <section className="login-intro">
        <Logo /><div><h1>Twój trening.<br />Twój rytm.</h1><p>Małe kroki. Wielkie cele. I szczurek, który Ci kibicuje.</p></div>
        <Mascot state="welcome" />
      </section>
      <section className="login-form">
        <button className="icon-button theme-toggle" title="Zmień motyw" aria-label="Zmień motyw" onClick={toggleTheme}>{theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}</button>
        <h2>{selection ? selection.name : "Wybierz profil"}</h2>
        <p>{selection ? "Podaj PIN, aby otworzyć swój dziennik." : "Otwórz swój dziennik treningowy."}</p>
        {selection ? <form className="stack" onSubmit={event => { event.preventDefault(); void login(selection, pin); }}>
          <label>PIN<input type="password" autoFocus autoComplete="off" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} required value={pin} onChange={event => setPin(event.target.value)} /></label>
          <button className="button primary" disabled={busy}>Otwórz profil</button>
          <button className="text-button" type="button" onClick={() => { select(null); setPin(""); setError(""); }}>Wróć do wyboru profilu</button>
        </form> : <div className="profile-choices">{profiles.map(profile =>
          <button key={profile.id} className="profile-choice" disabled={busy} onClick={() => profile.locked ? select(profile) : void login(profile, "")}>
            <Avatar name={profile.name} /><strong>{profile.name}</strong><ChevronDown size={17} className="rotate-chevron" />
          </button>)}</div>}
        {error && <div className="notice" role="alert">{error}</div>}
      </section>
    </div>
  </main>;
}

function Workspace({ session, theme, toggleTheme, logout, replaceToken }: {
  session: Session; theme: string; toggleTheme: () => void; logout: () => void; replaceToken: (token: string) => void;
}) {
  const { profile, token } = session;
  const api = useMemo(() => client(token), [token]);
  const cacheKey = "data:" + profile.id;
  const [data, setData] = useState<Data | null>(() => read(cacheKey, null));
  const [view, setView] = useState<View>("home");
  const [focusEvolution, setFocusEvolution] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("settings");
  const [editing, setEditing] = useState("");
  const [summary, setSummary] = useState("");
  const [manual, setManual] = useState<Workout | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const operating = useRef(false);
  const creation = useRef<{ key: string; id: string } | null>(null);
  const loadSequence = useRef(0);

  const refresh = useCallback(async () => {
    const sequence = ++loadSequence.current;
    const updated = await api.load();
    if (loadSequence.current === sequence) {
      setData(updated);
      write(cacheKey, updated);
    }
  }, [api, cacheKey]);

  useEffect(() => {
    let alive = true;
    const load = () => refresh().then(() => { if (alive) setError(""); }).catch(reason => {
      if (!alive) return;
      if (reason instanceof ApiError && reason.status === 401) logout();
      else setError("Nie udało się odświeżyć danych. Sprawdź połączenie.");
    });
    void load();
    window.addEventListener("online", load);
    return () => { alive = false; loadSequence.current++; window.removeEventListener("online", load); };
  }, [refresh, logout]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  const onSaved = useCallback((workout: Workout) => {
    setData(previous => {
      if (!previous) return previous;
      const updated = { ...previous, workouts: workoutsWithPending(previous.workouts, workout) };
      write(cacheKey, updated);
      return updated;
    });
    if (workout.status !== "in_progress") void refresh().catch(() => {});
  }, [cacheKey, refresh]);
  const sync = useWorkoutSync(profile.id, api.save, onSaved);

  function go(next: View) {
    setView(next); setFocusEvolution(false); setEditing(""); setSummary(""); setManual(null); setError("");
    window.scrollTo(0, 0);
  }
  function open(id: string) { go("workout"); setEditing(id); }
  function showSummary(id: string) { go("history"); setSummary(id); }
  function manageTemplates() { go("profile"); setTab("templates"); }

  function execute(action: () => Promise<unknown>, message?: string, reload = true) {
    if (operating.current) return;
    operating.current = true;
    setBusy(true); setError("");
    void (async () => {
      try {
        await action();
        if (message) setToast(message);
        if (reload) await refresh();
      } catch (reason) {
        setError(errorMessage(reason));
      } finally { operating.current = false; setBusy(false); }
    })();
  }

  function begin(source: { template_id?: string; repeat_id?: string } = {}) {
    execute(async () => {
      const key = JSON.stringify(source);
      if (creation.current?.key !== key) creation.current = { key, id: newId() };
      const workout = await api.request<Workout>("/workouts", "POST", { ...source, id: creation.current.id });
      creation.current = null;
      onSaved(workout);
      open(workout.id);
    }, undefined, false);
  }

  function addExercise(workout: Workout, exercise: Exercise, draft = false) {
    execute(async () => {
      let result: WorkoutExercise;
      try {
        result = await api.request<WorkoutExercise>(`/exercises/${exercise.id}/snapshot`);
      } catch (reason) {
        if (reason instanceof ApiError) throw reason;
        result = offlineSnapshot(exercise, data?.workouts ?? [], workout.started_at);
      }
      const add = (current: Workout) => current.exercises.length >= 60 ? current : { ...current, exercises: [...current.exercises, result] };
      if (draft) setManual(current => current ? add(current) : null);
      else sync.edit(workout, add);
    }, undefined, false);
  }

  const enriched = data ? { ...data, workouts: workoutsWithPending(data.workouts, sync.pending) } : null;
  const active = enriched?.workouts.find(item => item.status === "in_progress");
  const editable = enriched?.workouts.find(item => item.id === editing);
  const completed = enriched?.workouts.find(item => item.id === summary);
  const editor = manual ?? editable;

  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand-button" aria-label="Gymigo — strona główna" onClick={() => go("home")}><Logo /></button>
      <nav aria-label="Menu główne">{navigation.map(([key, title, Icon]) =>
        <button key={key} className={view === key ? "nav-link current" : "nav-link"} aria-current={view === key ? "page" : undefined} onClick={() => go(key)}>
          <Icon size={20} strokeWidth={2} /><span>{title}</span>
        </button>)}</nav>
      <button className="sidebar-profile" onClick={() => { go("profile"); setTab("settings"); }}><Avatar name={profile.name} small />
        <span><strong>{profile.name}</strong><small>{data?.stats.rank ?? "Profil"}</small></span><ChevronDown size={15} /></button>
    </aside>
    <div className="app-main">
      <header className="topbar"><button className="brand-button mobile-brand" onClick={() => go("home")}><Logo /></button>
        <span className="topbar-title">Mój dziennik</span>
        <div className="inline topbar-actions">
          <button className="icon-button theme-toggle" aria-label="Zmień motyw" onClick={toggleTheme}>{theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}</button>
          <button className="button account-button" aria-label="Zmień profil" onClick={logout}><span>Zmień profil</span><LogOut size={16} /></button>
        </div></header>
      <main className="main-content">
        {error && <div className="notice" role="alert"><WifiOff size={17} />{error}</div>}
        {sync.error && <div className="notice" role="alert"><div>{sync.error}
          {sync.conflict && sync.pending && <div className="chips"><button className="text-button" onClick={() => {
            const id = sync.pending?.id;
            if (id) execute(async () => sync.resolve(await api.request<Workout>("/workouts/" + id), false), undefined, false);
          }}>Wczytaj wersję z serwera</button><button className="text-button" onClick={() => {
            const id = sync.pending?.id;
            if (id && window.confirm("Zastąpić zmiany z drugiego urządzenia wersją lokalną?")) execute(async () =>
              sync.resolve(await api.request<Workout>("/workouts/" + id), true), undefined, false);
          }}>Zachowaj moje zmiany</button></div>}</div></div>}
        {toast && <div className="toast" role="status">{toast}</div>}
        {!enriched ? <div className="page-intro"><h1>Gymigo</h1><p>{error ? "Dane tego profilu są chwilowo niedostępne." : "Wczytywanie dziennika…"}</p>
          {error && <button className="button secondary" onClick={() => execute(refresh, undefined, false)}>Spróbuj ponownie</button>}</div> :
          editor ? <Editor key={editor.id} workout={editor} exercises={enriched.exercises} manual={!!manual} busy={busy}
            edit={recipe => manual ? setManual(value => value && recipe(value)) : sync.edit(editor, recipe)}
            add={exercise => addExercise(editor, exercise, !!manual)}
            exit={() => { setEditing(""); setManual(null); }}
            saveStatus={manual ? "Wersja robocza" : sync.status} level={enriched.stats.level} accessory={enriched.settings.mascot}
            cancel={() => {
              if (window.confirm("Anulować rozpoczęty trening?")) {
                sync.edit(editor, item => ({ ...item, status: "cancelled", rest_until: null }));
                go("workout");
              }
            }}
            finished={() => {
              if (manual) {
                execute(async () => {
                  const { template_id: _source, id, ...body } = manual;
                  const saved = await api.request<Workout>("/workouts/manual", "POST", { ...body, id });
                  onSaved(saved); showSummary(saved.id);
                }, "Zapisano trening.", false);
              } else {
                if (editor.status === "in_progress") sync.edit(editor, item => ({
                  ...item, status: "completed", ended_at: new Date(Math.max(Date.now(), Date.parse(item.started_at))).toISOString(), rest_until: null,
                }));
                showSummary(editor.id);
              }
            }} /> :
            completed ? <Summary workout={completed} data={enriched} close={() => go("history")}
              edit={() => open(completed.id)}
              remove={() => {
                if (sync.pending?.id === completed.id) { setError("Poczekaj na zapis, zanim usuniesz trening."); return; }
                if (window.confirm("Trwale usunąć ten trening z historii?")) execute(async () => {
                  await api.request(`/workouts/${completed.id}?version=${completed.version}`, "DELETE"); go("history");
                }, "Usunięto trening.");
              }}
              template={() => execute(() => api.request(`/workouts/${completed.id}/template`, "POST"), "Utworzono szablon.")} /> :
              view === "home" ? <Dashboard data={enriched} active={active} go={go} open={open} summary={showSummary}
                openEvolution={() => { go("progress"); setFocusEvolution(true); }} /> :
                view === "workout" ? <WorkoutStart data={enriched} active={active} begin={begin} resume={() => active && open(active.id)} manage={manageTemplates} /> :
                  view === "history" ? <History data={enriched} open={showSummary} download={kind => execute(() => api.download(kind), undefined, false)}
                    manual={() => {
                      const stamp = new Date().toISOString();
                      setManual({ id: newId(), template_id: null, version: 1, name: "Trening", started_at: stamp, ended_at: stamp,
                        status: "completed", mood: null, notes: "", rest_until: null, exercises: [] });
                    }} /> :
                    view === "progress" ? <Progress data={enriched} focusEvolution={focusEvolution} /> :
                      <ProfileView data={enriched} profile={profile} tab={tab} setTab={setTab} request={api.request} execute={execute} replaceToken={replaceToken} />}
      </main>
    </div>
  </div>;
}

function errorMessage(reason: unknown) {
  if (reason instanceof TypeError && !navigator.onLine) return "Brak połączenia z internetem.";
  return reason instanceof Error ? reason.message : "Wystąpił nieoczekiwany błąd.";
}

function offlineSnapshot(exercise: Exercise, history: Workout[], before: string): WorkoutExercise {
  const params = exercise.personal ?? parameters(exercise);
  const previous = history.filter(workout => workout.status === "completed" && Date.parse(workout.started_at) <= Date.parse(before))
    .flatMap(workout => workout.exercises)
    .find(item => item.exercise_id === exercise.id && item.measure === exercise.measure && !item.skipped && item.sets.some(row => row.done && !row.warmup));
  const sets = previous?.sets.filter(row => row.done && !row.warmup) ?? [];
  const fallback = {
    weight: exercise.measure === "weight" ? params.weight : null,
    reps: exercise.measure === "weight" || exercise.measure === "reps" ? params.reps_min : null,
    seconds: exercise.measure === "time" || exercise.measure === "distance" ? params.seconds : null,
    meters: exercise.measure === "distance" ? params.meters : null,
  };
  return {
    id: newId(), exercise_id: exercise.id, name: exercise.name, muscle: exercise.muscle, measure: exercise.measure,
    parameters: params, notes: "", skipped: false, difficulty: null, pain: false, previous: sets[0]?.actual ?? null,
    suggestion: previous?.pain ? "pain" : previous?.difficulty === "too_hard" ? "decrease" : null,
    sets: Array.from({ length: params.sets }, (_, index) => {
      const values = sets[Math.min(index, sets.length - 1)]?.actual ?? fallback;
      return { id: newId(), planned: { ...values }, actual: { ...values }, done: false, warmup: false };
    }),
  };
}

createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => { void navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}
