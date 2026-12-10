/// <reference types="node" />

import assert from "node:assert/strict";
import { test } from "node:test";
import type { TreadmillIntervalInput, TreadmillWorkout } from "../types.ts";
import { getIntervalAverages, getWorkoutProgress, getWorkoutScore } from "../utils.ts";

function workout(id: string, date: string, intervals: TreadmillIntervalInput[]): TreadmillWorkout {
  return {
    id,
    user_id: "user",
    workout_date: date,
    created_at: `${date}T12:00:00Z`,
    updated_at: `${date}T12:00:00Z`,
    treadmill_intervals: intervals.map((interval, position) => ({
      ...interval,
      id: `${id}-${position}`,
      workout_id: id,
      position,
    })),
  };
}

test("scores, averages, intensity, and personal bests use unrounded interval data", () => {
  const workouts = [
    workout("a", "2026-11-28", [{ duration_minutes: 2, incline: 2, speed: 8 }, { duration_minutes: 6, incline: 4, speed: 12 }]),
    workout("b", "2026-11-29", [{ duration_minutes: 10, incline: 0, speed: 5 }]),
  ];
  const progress = getWorkoutProgress(workouts);
  assert.ok(Math.abs(getWorkoutScore(workouts[0].treadmill_intervals) - 120) < 1e-10);
  assert.equal(getIntervalAverages(workouts[0].treadmill_intervals)?.speed, 11);
  assert.ok(Math.abs((progress.averageScore ?? 0) - 85) < 1e-10);
  assert.ok(Math.abs((progress.averageIntensity ?? 0) - 170 / 18) < 1e-10);
  assert.equal(progress.personalBests?.duration, 10);
  assert.ok(Math.abs((progress.personalBests?.intensity ?? 0) - 15) < 1e-10);
});

test("recent trend and rolling averages follow dates, not input or table order", () => {
  const workouts = Array.from({ length: 10 }, (_, index) =>
    workout(String(index), `2026-11-${String(index + 1).padStart(2, "0")}`, [
      { duration_minutes: 1, incline: 0, speed: index + 1 },
    ]),
  ).reverse();
  const original = workouts.map((entry) => entry.id);
  const progress = getWorkoutProgress(workouts);
  assert.equal(progress.recent?.latest, 8);
  assert.equal(progress.recent?.previous, 3);
  assert.ok(Math.abs((progress.recent?.changePercent ?? 0) - 500 / 3) < 1e-10);
  assert.equal(progress.history[3].rollingAverage, null);
  assert.equal(progress.history[4].rollingAverage, 3);
  assert.equal(progress.history[9].rollingAverage, 8);
  assert.deepEqual(workouts.map((entry) => entry.id), original);
  assert.equal(getWorkoutProgress(workouts.slice(0, 9)).recent, null);
});

test("weekly totals use local Monday boundaries, including month and year transitions", () => {
  const workouts = [
    workout("before", "2026-12-20", [{ duration_minutes: 100, incline: 0, speed: 1 }]),
    workout("previous-start", "2026-12-21", [{ duration_minutes: 2, incline: 0, speed: 1 }]),
    workout("previous-end", "2026-12-27", [{ duration_minutes: 3, incline: 0, speed: 1 }]),
    workout("current-start", "2026-12-28", [{ duration_minutes: 4, incline: 0, speed: 1 }]),
    workout("current-end", "2027-01-03", [{ duration_minutes: 5, incline: 0, speed: 1 }]),
    workout("next", "2027-01-04", [{ duration_minutes: 100, incline: 0, speed: 1 }]),
  ];
  assert.deepEqual(getWorkoutProgress(workouts, new Date(2027, 0, 3, 23, 59)).weekly, {
    minutes: 9,
    previousMinutes: 5,
    count: 2,
    previousCount: 2,
  });
  assert.equal(getWorkoutProgress(workouts, new Date(2027, 0, 4)).weekly.previousMinutes, 9);
});

test("empty and zero-time histories do not produce NaN or infinite percentages", () => {
  const empty = getWorkoutProgress([]);
  assert.equal(empty.averageScore, null);
  assert.equal(empty.averageIntensity, null);
  assert.equal(empty.personalBests, null);
  assert.deepEqual(empty.history, []);
  const zeros = Array.from({ length: 10 }, (_, index) => workout(String(index), "2026-11-29", []));
  const progress = getWorkoutProgress(zeros);
  assert.equal(progress.averageIntensity, null);
  assert.equal(progress.recent?.changePercent, null);
  assert.equal(progress.personalBests?.intensity, null);
  assert.equal(getIntervalAverages([]), null);
  assert.equal(getWorkoutScore([]), 0);
});
