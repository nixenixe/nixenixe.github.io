import { useEffect, useState } from "react";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import { getTreadmillWorkouts } from "./serves";
import type { TreadmillWorkout } from "./types";
import { WorkoutsPage } from "./WorkoutsPage";

export const Workouts = () => {
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [workouts, setWorkouts] = useState<
    FetchResultWithData<TreadmillWorkout[]> | null
  >(null);

  useEffect(() => {
    let active = true;
    getTreadmillWorkouts().then(
      (result) => { if (active) setWorkouts(result); },
      () => { if (active) setWorkouts("ERROR"); },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  const refreshWorkouts = async () => {
    await getTreadmillWorkouts().then(setWorkouts, () => setWorkouts("ERROR"));
  };

  if (workouts === null) {
    return <FullPageSpinner />;
  }

  if (workouts === "ERROR") {
    return <Message type="error" onRetry={() => {
      setWorkouts(null);
      setLoadAttempt((attempt) => attempt + 1);
    }}>Couldn't load workouts. Please try again.</Message>;
  }

  return <WorkoutsPage workouts={workouts} refreshWorkouts={refreshWorkouts} />;
};
