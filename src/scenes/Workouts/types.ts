export type TreadmillInterval = {
  id: string;
  workout_id: string;
  position: number;
  duration_minutes: number;
  speed: number;
  incline: number;
};

export type TreadmillWorkout = {
  id: string;
  user_id: string;
  workout_date: string;
  created_at: string;
  updated_at: string;
  treadmill_intervals: TreadmillInterval[];
};

export type TreadmillIntervalInput = Pick<
  TreadmillInterval,
  "duration_minutes" | "speed" | "incline"
>;

export type TreadmillWorkoutInput = {
  workout_date: string;
  intervals: TreadmillIntervalInput[];
};