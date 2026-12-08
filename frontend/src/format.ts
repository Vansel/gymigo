import type { Exercise, Measure, Parameters, Values, Workout } from "./types";

export const dayNames = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Ndz"];
export const measures: Record<Measure, string> = {
  weight: "Ciężar i powtórzenia", reps: "Powtórzenia", time: "Czas", distance: "Czas i dystans",
};
export const fields: Record<Measure, (keyof Values)[]> = {
  weight: ["weight", "reps"], reps: ["reps"], time: ["seconds"], distance: ["seconds", "meters"],
};
export const labels: Record<keyof Values, string> = {
  weight: "Ciężar (kg)", reps: "Powtórzenia", seconds: "Czas (s)", meters: "Dystans (m)",
};
export const number = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });
export const defaults: Parameters = { sets: 3, reps_min: 8, reps_max: 12, weight: null, seconds: null, meters: null, rest: 90, step: 2.5 };

export function parameters({ sets, reps_min, reps_max, weight, seconds, meters, rest, step }: Parameters): Parameters {
  return { sets, reps_min, reps_max, weight, seconds, meters, rest, step };
}

export function dateLabel(value: string, tz?: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) {
  return new Intl.DateTimeFormat("pl-PL", { timeZone: tz, ...options }).format(new Date(value.length === 10 ? value + "T12:00:00Z" : value));
}

export function dateKey(value: string, tz: string) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(value));
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
}

export function dayOffset(value: string, offset: number) {
  const date = new Date(value + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function duration(seconds: number) {
  if (seconds < 60) return seconds + " s";
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? minutes + " min" : Math.floor(minutes / 60) + " h " + minutes % 60 + " min";
}

export function formatValues(values: Values, measure: Measure) {
  const format = (key: keyof Values, unit: string) => values[key] === null ? "–" : number.format(values[key]) + unit;
  if (measure === "weight") return format("weight", " kg") + " × " + format("reps", "");
  if (measure === "reps") return format("reps", " powt.");
  if (measure === "time") return format("seconds", " s");
  return format("meters", " m") + " · " + format("seconds", " s");
}

export function exerciseName(exercises: Exercise[], id: string) {
  return exercises.find(item => item.id === id)?.name ?? "Ćwiczenie";
}

export function fromLocalInput(value: string) {
  return value ? new Date(value).toISOString() : null;
}

export function localInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function workoutsWithPending(workouts: Workout[], pending: Workout | null) {
  if (!pending) return workouts;
  return [pending, ...workouts.filter(item => item.id !== pending.id)]
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
}

export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
