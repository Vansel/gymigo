export type Measure = "weight" | "reps" | "time" | "distance";
export type Difficulty = "easy" | "optimal" | "hard" | "too_hard";
export type Suggestion = "increase" | "decrease" | "pain";
export type Accessory = "" | "sport" | "gold" | "royal";
export type View = "home" | "workout" | "history" | "progress" | "profile";

export interface Profile { id: string; name: string; locked: boolean }
export interface Parameters {
  sets: number; reps_min: number; reps_max: number; weight: number | null;
  seconds: number | null; meters: number | null; rest: number; step: number;
}
export interface Exercise extends Parameters {
  id: string; name: string; muscle: string; secondary: string; measure: Measure;
  equipment: string; description: string; media: string | null; archived: boolean;
  personal: Parameters | null;
}
export interface TemplateItem { exercise_id: string; parameters: Parameters }
export interface Template { id: string; name: string; items: TemplateItem[] }
export interface Values { weight: number | null; reps: number | null; seconds: number | null; meters: number | null }
export interface WorkoutSet { id: string; planned: Values; actual: Values; done: boolean; warmup: boolean }
export interface WorkoutExercise {
  id: string; exercise_id: string; name: string; muscle: string; measure: Measure;
  parameters: Parameters; sets: WorkoutSet[]; previous: Values | null;
  suggestion: Suggestion | null; difficulty: Difficulty | null; pain: boolean;
  skipped: boolean; notes: string;
}
export interface Workout {
  id: string; version: number; template_id: string | null; name: string;
  started_at: string; ended_at: string | null; status: "in_progress" | "completed" | "cancelled";
  notes: string; mood: "great" | "good" | "tired" | null;
  rest_until: string | null; exercises: WorkoutExercise[];
}
export interface Settings {
  id: string; goal: number; days: number[]; reminder_time: string; timezone: string;
  reminders: boolean; recovery_time: string; rest_notifications: boolean; completion_notifications: boolean;
  recovery_notifications: boolean; achievement_notifications: boolean; level_notifications: boolean;
  partner_notifications: boolean; share_goal: boolean; share_templates: boolean;
  pause_from: string | null; pause_until: string | null; mascot: Accessory; owned_mascot: Accessory[];
}
export interface RecordEntry { exercise_id: string; name: string; measure: Measure; result: Values; date: string }
export interface Score { xp: number; records: RecordEntry[]; seconds: number; volume: number; sets: number }
export interface Badge { id: string; name: string; description: string; emoji: string; unlocked: boolean }
export interface TrendPoint extends Values { date: string; volume: number }
export interface Stats {
  today: string; week_start: string; week_count: number; week_goal: number; week_days: number[];
  streak: number; xp: number; rank: string; level: number; rank_floor: number; next_xp: number | null;
  coins: number; total: number; month_count: number; year_count: number;
  total_seconds: number; total_sets: number; total_volume: number; muscles: Record<string, number>;
  scores: Record<string, Score>; records: RecordEntry[]; badges: Badge[];
  trends: { exercise_id: string; name: string; measure: Measure; points: TrendPoint[]; per_week: number }[];
  suggestions: { exercise_id: string; name: string; kind: Suggestion }[];
}
export interface Data { exercises: Exercise[]; templates: Template[]; workouts: Workout[]; settings: Settings; stats: Stats }
export interface Partner {
  name: string; progress: { count: number; goal: number; combined_count: number; combined_goal: number; both_achieved: boolean } | null;
  templates: Template[]; reactions: { id: string; from: string; at: string; emoji: string }[];
}
