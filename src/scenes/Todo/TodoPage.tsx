import { Button, Grid, GridItem, HStack, Text } from "@chakra-ui/react";
import { useState } from "react";
import { FaSortAlphaDown } from "react-icons/fa";
import { FaSortAlphaUp } from "react-icons/fa";
import { TaskBox } from "./TaskBox";
import type { SortType, Task, TodoSettings } from "./types";
import { TodoTopBar } from "./TodoTopBar";
import { AddTask } from "./AddTask";
import { PageHeader } from "@/components/PageHeader";

interface TodoPageProps {
  tasks: Task[];
  settings: TodoSettings;
  refreshSettings: () => Promise<void>;
  refreshTasks: () => Promise<void>;
}

export const TodoPage = ({
  tasks,
  settings,
  refreshSettings,
  refreshTasks,
}: TodoPageProps) => {
  const endTime = settings.end_time?.slice(0, 2) ?? "18";
  const [sortBy, setSortBy] = useState<SortType>({
    by: "title",
    direction: "asc",
  });

  const sortList = (list: Task[]) => {
    const directionMultiplier = sortBy.direction === "asc" ? 1 : -1;

    return [...list].sort((a, b) => {
      // Always keep done tasks at the bottom
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }

      let result = 0;

      if (sortBy.by === "title") {
        result = a.title.localeCompare(b.title, "nb", {
          sensitivity: "base",
        });
      }

      if (sortBy.by === "duration_minutes") {
        result = a.duration_minutes - b.duration_minutes;
      }

      return result * directionMultiplier;
    });
  };

  return (
    <>
      <PageHeader title="To-do" />
      <TodoTopBar
        tasks={tasks}
        savedEndTime={endTime}
        refreshSettings={refreshSettings}
      />
      <AddTask refreshTasks={refreshTasks} />
      <HStack w="full" justifyContent="end" marginTop="2">
        <Button
          variant="ghost"
          size="xs"
          textDecoration={sortBy.by === "title" ? "underline" : "none"}
          aria-pressed={sortBy.by === "title"}
          aria-label={`Sort by task name, ${sortBy.by === "title" ? `currently ${sortBy.direction === "asc" ? "ascending" : "descending"}` : "not selected"}`}
          onClick={() =>
            setSortBy({
              by: "title",
              direction: sortBy.direction === "asc" ? "desc" : "asc",
            })
          }
        >
          Task
          {sortBy.by === "title" && sortBy.direction === "asc" ? (
            <FaSortAlphaDown aria-hidden="true" />
          ) : (
            <FaSortAlphaUp aria-hidden="true" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          textDecoration={
            sortBy.by === "duration_minutes" ? "underline" : "none"
          }
          aria-pressed={sortBy.by === "duration_minutes"}
          aria-label={`Sort by duration, ${sortBy.by === "duration_minutes" ? `currently ${sortBy.direction === "asc" ? "ascending" : "descending"}` : "not selected"}`}
          onClick={() =>
            setSortBy({
              by: "duration_minutes",
              direction: sortBy.direction === "asc" ? "desc" : "asc",
            })
          }
        >
          Duration
          {sortBy.by === "duration_minutes" && sortBy.direction === "asc" ? (
            <FaSortAlphaDown aria-hidden="true" />
          ) : (
            <FaSortAlphaUp aria-hidden="true" />
          )}
        </Button>
      </HStack>
      {tasks.length === 0 && (
        <Text role="status" color="fg.muted" paddingBlock="6">
          No tasks.
        </Text>
      )}
      <Grid
        paddingTop="2"
        templateColumns={{ base: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))", xl: "repeat(3, minmax(0, 1fr))" }}
        gap="4"
      >
        {sortList(tasks).map((task) => (
          <GridItem key={task.id} minW="0">
            <TaskBox
              task={task}
              refreshTasks={refreshTasks}
            />
          </GridItem>
        ))}
      </Grid>
    </>
  );
};
