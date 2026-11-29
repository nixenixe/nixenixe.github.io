import type { TreadmillInterval, TreadmillWorkout } from "./types";

export function getWorkoutDuration(intervals: TreadmillInterval[]) {
  return intervals.reduce((sum, interval) => sum + interval.duration_minutes, 0);
}

export function getIntervalAverages(intervals: TreadmillInterval[]) {
  if (intervals.length === 0) return null;

  const totalTime = getWorkoutDuration(intervals);
  return {
    duration_minutes: totalTime / intervals.length,
    incline: totalTime > 0
      ? intervals.reduce((sum, interval) => sum + interval.incline * interval.duration_minutes, 0) / totalTime
      : null,
    speed: totalTime > 0
      ? intervals.reduce((sum, interval) => sum + interval.speed * interval.duration_minutes, 0) / totalTime
      : null,
  };
}

export function getWorkoutScore(intervals: TreadmillInterval[]) {
  return intervals.reduce(
    (sum, interval) => sum + interval.speed * interval.duration_minutes * (1 + interval.incline / 10),
    0,
  );
}

function localDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function getWorkoutProgress(workouts: TreadmillWorkout[], now = new Date()) {
  const chronological = [...workouts].sort((a, b) =>
    a.workout_date.localeCompare(b.workout_date) || a.created_at.localeCompare(b.created_at),
  );
  const history = chronological.map((workout) => {
    const duration = getWorkoutDuration(workout.treadmill_intervals);
    const score = getWorkoutScore(workout.treadmill_intervals);
    return {
      id: workout.id,
      date: workout.workout_date,
      duration,
      score,
      intensity: duration > 0 ? score / duration : null,
    };
  });
  const totalScore = history.reduce((sum, workout) => sum + workout.score, 0);
  const totalMinutes = history.reduce((sum, workout) => sum + workout.duration, 0);
  const recent = history.length >= 10 ? {
    latest: history.slice(-5).reduce((sum, workout) => sum + workout.score, 0) / 5,
    previous: history.slice(-10, -5).reduce((sum, workout) => sum + workout.score, 0) / 5,
  } : null;

  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const previousMonday = new Date(monday);
  previousMonday.setDate(previousMonday.getDate() - 7);
  const nextMonday = new Date(monday);
  nextMonday.setDate(nextMonday.getDate() + 7);
  const currentStart = localDateKey(monday);
  const previousStart = localDateKey(previousMonday);
  const currentEnd = localDateKey(nextMonday);
  const currentWeek = history.filter((workout) => workout.date >= currentStart && workout.date < currentEnd);
  const previousWeek = history.filter((workout) => workout.date >= previousStart && workout.date < currentStart);
  const intensities = history.flatMap((workout) => workout.intensity === null ? [] : [workout.intensity]);

  return {
    averageScore: history.length > 0 ? totalScore / history.length : null,
    averageIntensity: totalMinutes > 0 ? totalScore / totalMinutes : null,
    recent: recent === null ? null : {
      ...recent,
      changePercent: recent.previous > 0 ? (recent.latest - recent.previous) / recent.previous * 100 : null,
    },
    weekly: {
      minutes: currentWeek.reduce((sum, workout) => sum + workout.duration, 0),
      previousMinutes: previousWeek.reduce((sum, workout) => sum + workout.duration, 0),
      count: currentWeek.length,
      previousCount: previousWeek.length,
    },
    personalBests: history.length > 0 ? {
      score: history.reduce((best, workout) => Math.max(best, workout.score), 0),
      duration: history.reduce((best, workout) => Math.max(best, workout.duration), 0),
      intensity: intensities.length > 0 ? intensities.reduce((best, intensity) => Math.max(best, intensity), 0) : null,
    } : null,
    history: history.map((workout, index) => ({
      ...workout,
      rollingAverage: index >= 4
        ? history.slice(index - 4, index + 1).reduce((sum, entry) => sum + entry.score, 0) / 5
        : null,
    })),
  };
}
