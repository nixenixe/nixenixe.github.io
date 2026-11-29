import { useEffect, useState } from "react";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import { getTreadmillWorkouts } from "./serves";
import type { TreadmillWorkout } from "./types";
import { WorkoutsPage } from "./WorkoutsPage";

export const Workouts = () => {
  const [workouts, setWorkouts] = useState<
    FetchResultWithData<TreadmillWorkout[]> | null
  >(null);

  useEffect(() => {
    getTreadmillWorkouts().then(setWorkouts, () => setWorkouts("ERROR"));
  }, []);

  const refreshWorkouts = async () => {
    await getTreadmillWorkouts().then(setWorkouts, () => setWorkouts("ERROR"));
  };

  if (workouts === null) {
    return <FullPageSpinner />;
  }

  if (workouts === "ERROR") {
    return <Message type="error">Couldn't load workouts</Message>;
  }

  return <WorkoutsPage workouts={workouts} refreshWorkouts={refreshWorkouts} />;
};
