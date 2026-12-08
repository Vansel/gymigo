import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, read, write } from "./api";
import type { Workout } from "./types";

export function useWorkoutSync(
  profile: string,
  save: (workout: Workout) => Promise<Workout>,
  onSaved: (workout: Workout) => void,
) {
  const key = "pending:" + profile;
  const [pending, setPending] = useState<Workout | null>(() => read(key, null));
  const latest = useRef(pending);
  const [status, setStatus] = useState(pending ? "Oczekiwanie na zapis" : "Zapisano");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const update = useCallback((next: Workout | null) => {
    latest.current = next;
    setPending(next);
    return write(key, next);
  }, [key]);

  const edit = (workout: Workout, recipe: (current: Workout) => Workout) => {
    if (latest.current && latest.current.id !== workout.id) {
      setError("Dokończ zapis poprzedniego treningu, zanim zmienisz kolejny.");
      return;
    }
    if (update(recipe(latest.current ?? workout))) {
      setStatus("Zapisywanie…");
      setError("");
    } else {
      setError("Brak miejsca w pamięci urządzenia. Pozostaw tę kartę otwartą do zakończenia zapisu.");
    }
    setBlocked(false);
  };

  useEffect(() => {
    const resume = () => setAttempt(value => value + 1);
    window.addEventListener("online", resume);
    return () => window.removeEventListener("online", resume);
  }, []);

  useEffect(() => {
    if (!pending || conflict || blocked || busy.current) return;
    const timer = window.setTimeout(async () => {
      if (!navigator.onLine) { setStatus("Oczekiwanie na połączenie"); return; }
      busy.current = true;
      setStatus("Zapisywanie…");
      try {
        const saved = await save(pending);
        onSaved(saved);
        const current = latest.current;
        if (current === pending) {
          update(null);
          setStatus("Zapisano");
        } else if (current?.id === saved.id) {
          update({ ...current, version: saved.version });
        }
        setError("");
      } catch (reason) {
        if (reason instanceof ApiError && reason.status < 500) {
          setStatus("Zapis wstrzymany");
          setConflict(reason.status === 409);
          setBlocked(true);
          setError(reason.message);
        } else {
          setStatus("Oczekiwanie na połączenie");
          setTimeout(() => setAttempt(value => value + 1), 5000);
        }
      } finally {
        busy.current = false;
        if (latest.current !== pending) setAttempt(value => value + 1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [pending, save, onSaved, update, conflict, blocked, attempt]);

  const resolve = (server: Workout, keepLocal: boolean) => {
    const current = latest.current;
    update(keepLocal && current ? { ...current, version: server.version } : null);
    onSaved(server);
    setConflict(false);
    setBlocked(false);
    setError("");
    setStatus(keepLocal ? "Zapisywanie…" : "Zapisano");
  };

  return { pending, edit, status, error, conflict, resolve };
}
