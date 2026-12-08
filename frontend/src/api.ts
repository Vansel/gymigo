import type { Data, Workout } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function client(token?: string) {
  async function request<T>(route: string, method = "GET", data?: unknown): Promise<T> {
    const headers = new Headers();
    if (token) headers.set("X-Gymigo-Session", token);
    if (data !== undefined) headers.set("Content-Type", "application/json");
    const response = await fetch("/api" + route, {
      method, headers, body: data === undefined ? undefined : JSON.stringify(data), cache: "no-store",
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      const detail = error?.detail;
      throw new ApiError(response.status, typeof detail === "string" ? detail :
        detail?.[0]?.msg?.replace(/^Value error, /, "") || "Nie udało się wykonać tej operacji.");
    }
    if (response.status === 204) return undefined as T;
    return response.json();
  }

  return {
    request,
    async load(): Promise<Data> {
      const [exercises, templates, workouts, settings, stats] = await Promise.all([
        request<Data["exercises"]>("/exercises"), request<Data["templates"]>("/templates"),
        request<Data["workouts"]>("/workouts"), request<Data["settings"]>("/settings"), request<Data["stats"]>("/stats"),
      ]);
      return { exercises, templates, workouts, settings, stats };
    },
    save(workout: Workout): Promise<Workout> {
      const { id, template_id: _template, ...body } = workout;
      return request("/workouts/" + id, "PUT", body);
    },
    async download(kind: "json" | "csv") {
      const response = await fetch("/api/export/" + kind, { headers: { "X-Gymigo-Session": token ?? "" } });
      if (!response.ok) throw new ApiError(response.status, "Nie udało się pobrać historii.");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = "gymigo." + kind;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    },
  };
}

export function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem("gymigo:" + key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem("gymigo:" + key);
    else localStorage.setItem("gymigo:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
