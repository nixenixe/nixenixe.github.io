import type { FetchResultWithData } from "@/types";
import type { Task, TodoSettings } from "./types";
import { useEffect, useState } from "react";
import { getTodos, getTodoSettings } from "./server";
import { TodoPage } from "./TodoPage";
import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";

export const Todo = () => {
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [tasks, setTasks] = useState<FetchResultWithData<Task[]> | null>(null);
  const [settings, setSettings] = useState<FetchResultWithData<TodoSettings> | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    Promise.all([getTodos(), getTodoSettings()]).then(
      ([tasks, settings]) => {
        if (!active) return;
        setTasks(tasks);
        setSettings(settings);
      },
      () => {
        if (!active) return;
        setTasks("ERROR");
        setSettings("ERROR");
      },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  const refreshTasks = async () => {
    const result = await getTodos().catch(() => "ERROR" as const);
    setTasks(result);
  };

  const refreshSettings = async () => {
    const result = await getTodoSettings().catch(() => "ERROR" as const);
    setSettings(result);
  };

  if (tasks === null || settings === null) {
    return <FullPageSpinner />;
  }

  if (tasks === "ERROR" || settings === "ERROR") {
    return <Message type="error" onRetry={() => {
      setTasks(null);
      setSettings(null);
      setLoadAttempt((attempt) => attempt + 1);
    }}>Couldn't load tasks or settings. Please try again.</Message>;
  }

  return (
    <TodoPage
      tasks={tasks}
      settings={settings}
      refreshSettings={refreshSettings}
      refreshTasks={refreshTasks}
    />
  );
};
