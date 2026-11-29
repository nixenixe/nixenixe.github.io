import { supabase } from "@/supabaseClient";
import type { TreadmillWorkout, TreadmillWorkoutInput } from "./types";
import type { FetchResult, FetchResultWithData } from "@/types";

export async function getTreadmillWorkouts(): Promise<FetchResultWithData<TreadmillWorkout[]>> {
  const { data, error } = await supabase
    .from("treadmill_workouts")
    .select("*, treadmill_intervals(*)")
    .order("workout_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("position", {
      referencedTable: "treadmill_intervals",
      ascending: true,
    });

  if (error) {
    return "ERROR";
  }

  return data as TreadmillWorkout[];
}

export async function createTreadmillWorkout(
  values: TreadmillWorkoutInput,
): Promise<FetchResult> {
  const { error } = await supabase.rpc(
    "save_treadmill_workout",
    {
      p_workout_date: values.workout_date,
      p_intervals: values.intervals,
    },
  );

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function updateTreadmillWorkout(
  id: string,
  values: TreadmillWorkoutInput,
): Promise<FetchResult> {
  const { error } = await supabase.rpc(
    "save_treadmill_workout",
    {
      p_workout_id: id,
      p_workout_date: values.workout_date,
      p_intervals: values.intervals,
    },
  );

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function deleteTreadmillWorkout(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("treadmill_workouts")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}