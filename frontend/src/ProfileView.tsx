import { useEffect, useState } from "react";
import { Bell, Copy, Dumbbell, Pencil, Plus, Trash2, Users } from "lucide-react";
import { dateLabel, dayNames, defaults, fromLocalInput, localInput, measures, parameters } from "./format";
import type { Accessory, Data, Exercise, Measure, Parameters, Partner, Profile, Settings, Template, TemplateItem } from "./types";
import { Avatar, Empty, Mascot, Panel, ParameterFields, TemplateItems } from "./ui";

export type ProfileTab = "settings" | "exercises" | "templates" | "partner";
type Request = <T>(route: string, method?: string, data?: unknown) => Promise<T>;
type Execute = (action: () => Promise<unknown>, message?: string) => void;

export default function ProfileView({ profile, data, tab, setTab, request, execute, replaceToken }: {
  profile: Profile; data: Data; tab: ProfileTab; setTab: (tab: ProfileTab) => void;
  request: Request; execute: Execute; replaceToken: (token: string) => void;
}) {
  const tabs: [ProfileTab, string][] = [["settings", "Ustawienia"], ["exercises", "Ćwiczenia"], ["templates", "Szablony"], ["partner", "Tryb partnerski"]];
  return <div className="stack">
    <div className="page-intro split"><div><h1>Profil</h1><p>{profile.name} · {data.stats.rank}</p></div><Avatar name={profile.name} /></div>
    <div className="segmented profile-tabs">{tabs.map(([key, title]) =>
      <button key={key} className={tab === key ? "selected" : ""} onClick={() => setTab(key)}>{title}</button>)}</div>
    {tab === "settings" && <Preferences data={data} request={request} execute={execute} replaceToken={replaceToken} />}
    {tab === "exercises" && <Catalog exercises={data.exercises} request={request} execute={execute} />}
    {tab === "templates" && <Templates data={data} request={request} execute={execute} />}
    {tab === "partner" && <PartnerSection request={request} execute={execute} tz={data.settings.timezone} />}
  </div>;
}

function Preferences({ data, request, execute, replaceToken }: { data: Data; request: Request; execute: Execute; replaceToken: (token: string) => void }) {
  const [values, setValues] = useState(data.settings);
  const [current, setCurrent] = useState("");
  const [pin, setPin] = useState("");
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setValues(old => ({ ...old, [key]: value }));
  const timezones = Intl.supportedValuesOf?.("timeZone") ?? ["Europe/Warsaw", "UTC", "Europe/London", "America/New_York"];
  const accessories: [Accessory, string, number][] = [["", "Klasyczna opaska", 0], ["sport", "Opaska sportowa", 2], ["gold", "Złota opaska", 5], ["royal", "Korona", 10]];

  return <div className="stack">
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      const { id: _id, owned_mascot: _owned, ...body } = values;
      execute(async () => { const updated = await request<Settings>("/settings", "PUT", body); setValues(updated); }, "Zapisano ustawienia.");
    }}>
      <Panel title="Cele i regularność">
        <div className="form-grid">
          <label>Treningi w tygodniu<input type="number" min="1" max="14" value={values.goal} required onChange={event => set("goal", Number(event.target.value))} /></label>
          <label>Strefa czasowa<input list="timezone-list" value={values.timezone} required onChange={event => set("timezone", event.target.value)} />
            <datalist id="timezone-list">{timezones.map(tz => <option value={tz} key={tz} />)}</datalist></label>
          <label>Początek przerwy<input type="datetime-local" value={localInput(values.pause_from)} onChange={event => set("pause_from", fromLocalInput(event.target.value))} /></label>
          <label>Koniec przerwy<input type="datetime-local" value={localInput(values.pause_until)} onChange={event => set("pause_until", fromLocalInput(event.target.value))} /></label>
        </div>
      </Panel>
      <Panel title="Powiadomienia">
        <div className="stack">
          <div className="notification-group stack">
            <label className="check-label"><input type="checkbox" checked={values.reminders} onChange={event => set("reminders", event.target.checked)} /> Przypominaj mi o treningach</label>
            <label className="notification-time">Godzina przypomnienia<input type="time" value={values.reminder_time} required onChange={event => set("reminder_time", event.target.value)} /></label>
            <div><p>Dni treningowe</p><div className="chips">{dayNames.map((day, index) => <button type="button" className={values.days.includes(index) ? "chip selected" : "chip"}
              key={day} aria-pressed={values.days.includes(index)} onClick={() => set("days", values.days.includes(index) ? values.days.filter(item => item !== index) : [...values.days, index])}>{day}</button>)}</div>
              <small>Bez wybranych dni Gymigo przypomina codziennie, aż osiągniesz tygodniowy cel.</small></div>
          </div>
          <div className="notification-group stack">
            <label className="check-label"><input type="checkbox" checked={values.rest_notifications ?? false} onChange={event => set("rest_notifications", event.target.checked)} /> Powiadamiaj, gdy skończy się odpoczynek między seriami</label>
            <label className="check-label"><input type="checkbox" checked={values.completion_notifications ?? false} onChange={event => set("completion_notifications", event.target.checked)} /> Powiadamiaj po zakończeniu treningu</label>
          </div>
          <div className="notification-group stack">
            <label className="check-label"><input type="checkbox" checked={values.recovery_notifications ?? false} onChange={event => set("recovery_notifications", event.target.checked)} /> Przypominaj o regeneracji</label>
            <label className="notification-time">Godzina przypomnienia o regeneracji<input type="time" value={values.recovery_time ?? "19:00"} required onChange={event => set("recovery_time", event.target.value)} /></label>
            <small>W dni bez zaplanowanego treningu, podczas przerwy lub po osiągnięciu tygodniowego celu.</small>
          </div>
          <div className="notification-group stack">
            <label className="check-label"><input type="checkbox" checked={values.achievement_notifications ?? false} onChange={event => set("achievement_notifications", event.target.checked)} /> Powiadamiaj o nowych osiągnięciach</label>
            <label className="check-label"><input type="checkbox" checked={values.level_notifications ?? false} onChange={event => set("level_notifications", event.target.checked)} /> Powiadamiaj o awansach Gymigo</label>
            <label className="check-label"><input type="checkbox" checked={values.partner_notifications} onChange={event => set("partner_notifications", event.target.checked)} /> Powiadamiaj o osiągnięciach drugiej osoby</label>
          </div>
          <div className="chips"><button type="button" className="button secondary" onClick={() => execute(() => push(request, true), "Włączono powiadomienia na tym urządzeniu.")}><Bell size={17} /> Włącz na tym urządzeniu</button>
            <button type="button" className="text-button" onClick={() => execute(() => push(request, false), "Wyłączono powiadomienia na tym urządzeniu.")}>Wyłącz na tym urządzeniu</button></div>
        </div>
      </Panel>
      <Panel title="Prywatność"><div className="stack">
        <label className="check-label"><input type="checkbox" checked={values.share_goal} onChange={event => set("share_goal", event.target.checked)} /> Udostępniaj cel i tygodniowy postęp</label>
        <label className="check-label"><input type="checkbox" checked={values.share_templates} onChange={event => set("share_templates", event.target.checked)} /> Udostępniaj szablony drugiej osobie</label>
      </div></Panel>
      <Panel title="Twój Gymigo" action={<span className="date-chip">🧀 {data.stats.coins} monet</span>}>
        <div className="mascot-settings"><Mascot state="proud" accessory={values.mascot} level={data.stats.level} />
          <div className="stack"><strong>{data.stats.rank} · Poziom {data.stats.level}</strong><label>Akcesorium<select value={values.mascot} onChange={event => set("mascot", event.target.value as Accessory)}>
            {accessories.map(([key, name, cost]) => {
              const owned = key === "" || values.owned_mascot.includes(key);
              return <option key={key} value={key} disabled={!owned && data.stats.coins < cost}>{name}{!owned ? ` · ${cost} monet` : ""}</option>;
            })}</select></label></div></div>
      </Panel>
      <button className="button primary self-start" type="submit">Zapisz ustawienia</button>
    </form>
    <Panel title="PIN profilu">
      <form className="stack" onSubmit={event => {
        event.preventDefault();
        execute(async () => {
          const result = await request<{ token: string }>("/profile/pin", "PUT", { previous: current, pin });
          replaceToken(result.token); setCurrent(""); setPin("");
        }, "Zmieniono PIN profilu.");
      }}><div className="form-grid">
        <label>Dotychczasowy PIN<input type="password" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} value={current} onChange={event => setCurrent(event.target.value)} /></label>
        <label>Nowy PIN<input type="password" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} value={pin} onChange={event => setPin(event.target.value)} /></label></div>
        <small>PIN ma od 4 do 8 cyfr. Zostaw nowy PIN pusty, aby usunąć blokadę.</small>
        <button className="button secondary self-start">Zmień PIN</button></form>
    </Panel>
  </div>;
}

async function push(request: Request, enable: boolean) {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Powiadomienia wymagają obsługiwanej przeglądarki i HTTPS.");
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration?.active) throw new Error("Powiadomienia są dostępne po uruchomieniu wersji produkcyjnej.");
  const previous = await registration.pushManager.getSubscription();
  if (!enable) {
    if (previous) {
      await request("/push/subscriptions", "DELETE", { endpoint: previous.endpoint });
      await previous.unsubscribe();
    }
    return;
  }
  const { public_key } = await request<{ public_key: string | null }>("/push/key");
  if (!public_key) throw new Error("Administrator musi skonfigurować klucze Web Push.");
  if (await Notification.requestPermission() !== "granted") throw new Error("Przeglądarka nie zezwoliła na powiadomienia.");
  const bytes = Uint8Array.from(atob(public_key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(public_key.length / 4) * 4, "=")), value => value.charCodeAt(0));
  const subscription = previous ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
  const { endpoint, keys } = subscription.toJSON();
  await request("/push/subscriptions", "PUT", { endpoint, keys });
}

const blankExercise = (): Exercise => ({
  ...defaults, id: "", name: "", muscle: "", secondary: "", measure: "weight", equipment: "Hantle",
  description: "", media: null, archived: false, personal: null,
});

function Catalog({ exercises, request, execute }: { exercises: Exercise[]; request: Request; execute: Execute }) {
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [personal, setPersonal] = useState<{ exercise: Exercise; value: Parameters } | null>(null);
  if (editing) {
    const field = (key: keyof Exercise, value: string | null) => setEditing({ ...editing, [key]: value });
    return <Panel title={editing.id ? "Edytuj ćwiczenie" : "Nowe ćwiczenie"}>
      <form className="stack" onSubmit={event => {
        event.preventDefault();
        const { id, personal: _personal, archived: _archived, ...body } = editing;
        execute(async () => { await request("/exercises" + (id ? "/" + id : ""), id ? "PUT" : "POST", body); setEditing(null); }, "Zapisano ćwiczenie.");
      }}>
        <div className="form-grid">
          <label>Nazwa<input required maxLength={100} value={editing.name} onChange={event => field("name", event.target.value)} /></label>
          <label>Grupa mięśniowa<input required maxLength={100} value={editing.muscle} onChange={event => field("muscle", event.target.value)} /></label>
          <label>Dodatkowa grupa<input maxLength={100} value={editing.secondary} onChange={event => field("secondary", event.target.value)} /></label>
          <label>Sprzęt<input required maxLength={100} value={editing.equipment} onChange={event => field("equipment", event.target.value)} /></label>
          <label>Typ pomiaru<select value={editing.measure} onChange={event => field("measure", event.target.value)}>
            {Object.entries(measures).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
          <label>Link do instrukcji, zdjęcia lub GIF-a<input type="url" value={editing.media ?? ""} onChange={event => field("media", event.target.value || null)} /></label>
        </div>
        <ParameterFields value={editing} measure={editing.measure} onChange={value => setEditing({ ...editing, ...value })} />
        <label>Opis techniki<textarea value={editing.description} maxLength={4000} onChange={event => field("description", event.target.value)} /></label>
        <div className="inline"><button className="button primary">Zapisz ćwiczenie</button><button type="button" className="text-button" onClick={() => setEditing(null)}>Anuluj</button></div>
      </form>
    </Panel>;
  }
  if (personal) return <Panel title={"Moje ustawienia · " + personal.exercise.name}>
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      execute(async () => { await request(`/exercises/${personal.exercise.id}/personal`, "PUT", personal.value); setPersonal(null); }, "Zapisano Twoje ustawienia.");
    }}>
      <ParameterFields value={personal.value} measure={personal.exercise.measure} onChange={value => setPersonal({ ...personal, value })} />
      <div className="chips"><button className="button primary">Zapisz ustawienia</button>
        <button type="button" className="text-button" onClick={() => execute(async () => {
          await request(`/exercises/${personal.exercise.id}/personal`, "PUT", null); setPersonal(null);
        }, "Przywrócono ustawienia katalogu.")}>Przywróć domyślne</button>
        <button type="button" className="text-button" onClick={() => setPersonal(null)}>Anuluj</button></div>
    </form>
  </Panel>;
  const filtered = exercises.filter(item => item.archived === archived && (item.name + " " + item.muscle).toLocaleLowerCase("pl").includes(query.toLocaleLowerCase("pl")));
  return <Panel title="Katalog ćwiczeń" action={<button className="button secondary small" onClick={() => setEditing(blankExercise())}><Plus size={17} /> Dodaj</button>}>
    <div className="split catalog-controls"><input type="search" aria-label="Szukaj ćwiczenia" placeholder="Szukaj ćwiczenia" value={query} onChange={event => setQuery(event.target.value)} />
      <label className="check-label"><input type="checkbox" checked={archived} onChange={event => setArchived(event.target.checked)} /> Archiwum</label></div>
    {filtered.length ? <ul className="clean-list">{filtered.map(item => <li key={item.id} className="catalog-row">
      <details><summary><span className="tile-icon mint"><Dumbbell size={18} /></span><span><strong>{item.name}</strong><small>{item.muscle} · {item.equipment}</small></span></summary>
        <div className="stack catalog-detail"><p>{measures[item.measure as Measure]}</p>{item.description && <p className="note-text">{item.description}</p>}
          {item.media && <a className="text-button" href={item.media} target="_blank" rel="noreferrer">Otwórz instrukcję</a>}
          <div className="chips"><button className="button secondary small" onClick={() => setPersonal({ exercise: item, value: item.personal ?? parameters(item) })}>Moje ustawienia</button>
            <button className="text-button" onClick={() => setEditing(item)}><Pencil size={15} /> Edytuj wspólne</button>
            <button className="text-button" onClick={() => execute(() => request(`/exercises/${item.id}/archive`, "PUT", { archived: !item.archived }))}>
              {item.archived ? "Przywróć" : "Archiwizuj"}</button></div>
        </div></details>
    </li>)}</ul> : <Empty title="Brak ćwiczeń" />}
  </Panel>;
}

function Templates({ data, request, execute }: { data: Data; request: Request; execute: Execute }) {
  const [editing, setEditing] = useState<Template | null>(null);
  if (editing) return <Panel title={editing.id ? "Edytuj szablon" : "Nowy szablon"}>
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      const { id, ...body } = editing;
      execute(async () => { await request("/templates" + (id ? "/" + id : ""), id ? "PUT" : "POST", body); setEditing(null); }, "Zapisano szablon.");
    }}>
      <label>Nazwa szablonu<input required maxLength={100} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })} /></label>
      <TemplateItems items={editing.items} setItems={(items: TemplateItem[]) => setEditing({ ...editing, items })} exercises={data.exercises} />
      <div className="inline"><button className="button primary">Zapisz szablon</button><button type="button" className="text-button" onClick={() => setEditing(null)}>Anuluj</button></div>
    </form>
  </Panel>;
  return <Panel title="Moje szablony" action={<button className="button secondary small" onClick={() => setEditing({ id: "", name: "", items: [] })}><Plus size={16} /> Dodaj</button>}>
    {data.templates.length ? <ul className="clean-list">{data.templates.map(item => <li className="list-row" key={item.id}>
      <span className="tile-icon lavender"><Dumbbell size={18} /></span><span><strong>{item.name}</strong><small>Ćwiczenia: {item.items.length}</small></span>
      <span className="inline icon-actions"><button className="icon-button" aria-label={`Edytuj ${item.name}`} onClick={() => setEditing(item)}><Pencil size={16} /></button>
        <button className="icon-button" aria-label={`Duplikuj ${item.name}`} onClick={() => execute(() => request(`/templates/${item.id}/copy`, "POST"), "Utworzono kopię szablonu.")}><Copy size={16} /></button>
        <button className="icon-button" aria-label={`Usuń szablon ${item.name}`} onClick={() => {
          if (window.confirm("Usunąć ten szablon?")) execute(() => request(`/templates/${item.id}`, "DELETE"), "Usunięto szablon.");
        }}><Trash2 size={16} /></button></span>
    </li>)}</ul> : <Empty title="Nie masz jeszcze szablonów">Ułóż plan, który wykorzystasz w kolejnych treningach.</Empty>}
  </Panel>;
}

function PartnerSection({ request, execute, tz }: { request: Request; execute: Execute; tz: string }) {
  const [partner, setPartner] = useState<Partner | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    request<Partner>("/partner").then(result => { if (alive) setPartner(result); }).catch(reason => { if (alive) setError(reason.message); });
    return () => { alive = false; };
  }, [request]);
  if (error) return <div className="notice" role="alert">{error}</div>;
  if (!partner) return <Panel><p>Wczytywanie danych…</p></Panel>;
  return <div className="stack"><Panel title={partner.name} action={<span className="tile-icon lavender"><Users size={20} /></span>}>
    {partner.progress ? <div className="stack"><p>Cel tygodniowy: <strong>{partner.progress.count} / {partner.progress.goal}</strong>.</p>
      <p>Wspólny cel: <strong>{partner.progress.combined_count} / {partner.progress.combined_goal}</strong> treningów.</p>
      <p>Wyzwanie tygodnia: {partner.progress.both_achieved ? "❤️ Rat Couple. Oboje osiągnęliście swój cel!" : "Razem osiągnijcie swoje indywidualne cele."}</p></div>
      : <p>Postęp pojawi się po włączeniu udostępniania przez drugą osobę.</p>}
    <div className="chips">{["💪", "👏", "🧀", "🔥"].map(emoji => <button className="chip" key={emoji} aria-label={`Wyślij reakcję ${emoji}`}
      onClick={() => execute(() => request("/partner/reactions", "POST", { emoji }), "Wysłano reakcję.")}>{emoji}</button>)}</div>
  </Panel>
    <Panel title="Udostępnione szablony">{partner.templates.length ? <ul className="clean-list">{partner.templates.map(item => <li className="list-row" key={item.id}>
      <strong>{item.name}</strong><button className="text-button" onClick={() => execute(() => request(`/templates/${item.id}/copy`, "POST"), "Skopiowano szablon do Twojego profilu.")}><Copy size={16} /> Kopiuj</button></li>)}</ul>
      : <p>Brak udostępnionych szablonów.</p>}</Panel>
    <Panel title="Otrzymane reakcje">{partner.reactions.length ? <ul className="clean-list">{partner.reactions.map(item => <li className="list-row" key={item.id}>
      <span>{item.emoji} {item.from}</span><small>{dateLabel(item.at, tz)}</small></li>)}</ul> : <p>Tu pojawią się otrzymane reakcje.</p>}</Panel>
  </div>;
}
