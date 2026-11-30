import { Box, Button, HStack, IconButton, Popover, Table, Text } from "@chakra-ui/react";
import { Fragment, useState } from "react";
import { LuArrowDown, LuArrowUp, LuArrowUpDown, LuChevronDown, LuChevronRight, LuTrash2 } from "react-icons/lu";
import { toaster } from "@/components/ui/toaster-store";
import { WorkoutDialog } from "./WorkoutDialog";
import { WorkoutStats } from "./WorkoutStats";
import { deleteTreadmillWorkout } from "./serves";
import type { TreadmillWorkout } from "./types";
import { getIntervalAverages, getWorkoutDuration, getWorkoutScore } from "./utils";
import { PageHeader } from "@/components/PageHeader";

interface WorkoutsPageProps {
  workouts: TreadmillWorkout[];
  refreshWorkouts: () => Promise<void>;
}

type SortKey = "workout_date" | "total_duration" | "duration_minutes" | "incline" | "speed" | "score";

const sortColumns: { key: SortKey; label: string }[] = [
  { key: "workout_date", label: "Workout date" },
  { key: "total_duration", label: "Total duration (minutes)" },
  { key: "duration_minutes", label: "Average time (minutes)" },
  { key: "incline", label: "Average incline (%)" },
  { key: "speed", label: "Average speed (km/h)" },
  { key: "score", label: "Workout score" },
];

export const WorkoutsPage = ({ workouts, refreshWorkouts }: WorkoutsPageProps) => {
  const [deletingWorkoutId, setDeletingWorkoutId] = useState<string | null>(null);
  const [confirmingWorkoutId, setConfirmingWorkoutId] = useState<string | null>(null);
  const [expandedWorkoutIds, setExpandedWorkoutIds] = useState<string[]>([]);
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>({
    key: "workout_date",
    direction: "desc",
  });
  const sortedWorkouts = [...workouts].sort((a, b) => {
    const direction = sort.direction === "asc" ? 1 : -1;
    if (sort.key === "workout_date") {
      return a.workout_date.localeCompare(b.workout_date) * direction;
    }

    const aValue = sort.key === "total_duration"
      ? getWorkoutDuration(a.treadmill_intervals)
      : sort.key === "score"
        ? getWorkoutScore(a.treadmill_intervals)
        : getIntervalAverages(a.treadmill_intervals)?.[sort.key] ?? null;
    const bValue = sort.key === "total_duration"
      ? getWorkoutDuration(b.treadmill_intervals)
      : sort.key === "score"
        ? getWorkoutScore(b.treadmill_intervals)
        : getIntervalAverages(b.treadmill_intervals)?.[sort.key] ?? null;
    if (aValue === null) return bValue === null ? 0 : 1;
    if (bValue === null) return -1;
    return (aValue - bValue) * direction;
  });

  const toggleSort = (key: SortKey) => {
    setSort((previous) => ({
      key,
      direction: previous.key === key && previous.direction === "asc" ? "desc" : "asc",
    }));
  };

  const toggleWorkout = (id: string) => {
    setExpandedWorkoutIds((ids) =>
      ids.includes(id) ? ids.filter((expandedId) => expandedId !== id) : [...ids, id],
    );
  };

  const onDeleteWorkout = async (id: string) => {
    setDeletingWorkoutId(id);
    try {
      const result = await deleteTreadmillWorkout(id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't delete workout. Please try again later.",
          type: "error",
        });
        return;
      }

      toaster.create({ title: "Workout deleted successfully.", type: "success" });
      setConfirmingWorkoutId(null);
      await refreshWorkouts();
    } finally {
      setDeletingWorkoutId(null);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Workouts"
        actions={<WorkoutDialog refreshWorkouts={refreshWorkouts} />}
      />
      <WorkoutStats workouts={workouts} />
      <Table.ScrollArea marginTop="6" borderWidth="1px" borderRadius="lg" backgroundColor="bg.panel" tabIndex={0} role="region" aria-label="Workout history">
        <Table.Root>
          <Table.Header>
            <Table.Row>
              {sortColumns.map(({ key, label }) => (
                <Table.ColumnHeader
                  key={key}
                  aria-sort={sort.key === key
                    ? sort.direction === "asc" ? "ascending" : "descending"
                    : "none"}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    paddingX="0"
                    fontWeight="semibold"
                    aria-label={`${label}: sort ${sort.key === key && sort.direction === "asc" ? "descending" : "ascending"}`}
                    onClick={() => toggleSort(key)}
                  >
                    {label}
                    {sort.key !== key ? (
                      <LuArrowUpDown aria-hidden="true" />
                    ) : sort.direction === "asc" ? (
                      <LuArrowUp aria-hidden="true" />
                    ) : (
                      <LuArrowDown aria-hidden="true" />
                    )}
                  </Button>
                </Table.ColumnHeader>
              ))}
              <Table.ColumnHeader textAlign="end"></Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {workouts.length === 0 ? (
              <Table.Row>
                <Table.Cell colSpan={7} color="fg.muted">No workouts yet.</Table.Cell>
              </Table.Row>
            ) : (
              sortedWorkouts.map((workout) => {
                const expanded = expandedWorkoutIds.includes(workout.id);
                const averages = getIntervalAverages(workout.treadmill_intervals);
                const detailsId = `workout-intervals-${workout.id}`;

                return (
                  <Fragment key={workout.id}>
                    <Table.Row
                      cursor="pointer"
                      _hover={{ bg: "bg.muted" }}
                      onClick={() => toggleWorkout(workout.id)}
                    >
                      <Table.Cell whiteSpace="nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`${expanded ? "Collapse" : "Expand"} workout from ${workout.workout_date}`}
                          aria-expanded={expanded}
                          aria-controls={detailsId}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleWorkout(workout.id);
                          }}
                        >
                          {expanded ? <LuChevronDown aria-hidden="true" /> : <LuChevronRight aria-hidden="true" />}
                          <time dateTime={workout.workout_date}>
                            {new Date(`${workout.workout_date}T00:00:00`).toLocaleDateString(
                              undefined,
                              { year: "numeric", month: "short", day: "numeric" },
                            )}
                          </time>
                        </Button>
                      </Table.Cell>
                      <Table.Cell>
                        {getWorkoutDuration(workout.treadmill_intervals).toLocaleString(
                          undefined,
                          { maximumFractionDigits: 2 },
                        )}
                      </Table.Cell>
                      {(["duration_minutes", "incline", "speed"] as const).map((field) => (
                        <Table.Cell key={field}>
                          {averages?.[field]?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? "N/A"}
                        </Table.Cell>
                      ))}
                      <Table.Cell>
                        {getWorkoutScore(workout.treadmill_intervals).toLocaleString(
                          undefined,
                          { maximumFractionDigits: 2 },
                        )}
                      </Table.Cell>
                      <Table.Cell textAlign="end" onClick={(event) => event.stopPropagation()}>
                        <HStack justifyContent="end">
                          <WorkoutDialog
                            workout={workout}
                            refreshWorkouts={refreshWorkouts}
                            disabled={deletingWorkoutId !== null}
                          />
                          <Popover.Root
                            open={confirmingWorkoutId === workout.id}
                            onOpenChange={({ open }) => {
                              if (deletingWorkoutId !== null) return;
                              setConfirmingWorkoutId(open ? workout.id : null);
                            }}
                            positioning={{
                              placement: "bottom-end",
                              strategy: "fixed",
                              hideWhenDetached: true,
                            }}
                            closeOnEscape={deletingWorkoutId === null}
                            closeOnInteractOutside={deletingWorkoutId === null}
                            lazyMount
                            unmountOnExit
                          >
                            <Popover.Trigger asChild>
                              <IconButton
                                aria-label={`Delete workout from ${workout.workout_date}`}
                                title="Delete workout"
                                variant="ghost"
                                colorPalette="red"
                                size="sm"
                                loading={deletingWorkoutId === workout.id}
                                disabled={deletingWorkoutId !== null}
                              >
                                <LuTrash2 aria-hidden="true" />
                              </IconButton>
                            </Popover.Trigger>
                            <Popover.Positioner>
                              <Popover.Content textAlign="start">
                                <Popover.Arrow />
                                <Popover.Body>
                                  <Popover.Title fontWeight="bold">Delete workout?</Popover.Title>
                                  <Text fontSize="sm" marginTop="2">
                                    Delete the workout from {workout.workout_date}? This cannot be undone.
                                  </Text>
                                  <HStack justifyContent="end" marginTop="4">
                                    <Popover.CloseTrigger asChild>
                                      <Button variant="outline" size="xs" disabled={deletingWorkoutId !== null}>
                                        Cancel
                                      </Button>
                                    </Popover.CloseTrigger>
                                    <Button
                                      colorPalette="red"
                                      size="xs"
                                      loading={deletingWorkoutId === workout.id}
                                      disabled={deletingWorkoutId !== null}
                                      onClick={() => onDeleteWorkout(workout.id)}
                                    >
                                      Delete
                                    </Button>
                                  </HStack>
                                </Popover.Body>
                              </Popover.Content>
                            </Popover.Positioner>
                          </Popover.Root>
                        </HStack>
                      </Table.Cell>
                    </Table.Row>
                    <Table.Row id={detailsId} hidden={!expanded}>
                      <Table.Cell colSpan={7} bg="bg.muted">
                        <Table.Root size="sm" aria-label={`Intervals for workout from ${workout.workout_date}`}>
                          <Table.Header>
                            <Table.Row>
                              <Table.ColumnHeader>Interval</Table.ColumnHeader>
                              <Table.ColumnHeader>Time (minutes)</Table.ColumnHeader>
                              <Table.ColumnHeader>Incline (%)</Table.ColumnHeader>
                              <Table.ColumnHeader>Speed (km/h)</Table.ColumnHeader>
                            </Table.Row>
                          </Table.Header>
                          <Table.Body>
                            {workout.treadmill_intervals.length === 0 ? (
                              <Table.Row>
                                <Table.Cell colSpan={4}>No intervals.</Table.Cell>
                              </Table.Row>
                            ) : (
                              workout.treadmill_intervals.map((interval, index) => (
                                <Table.Row key={interval.id}>
                                  <Table.Cell>{index + 1}</Table.Cell>
                                  <Table.Cell>{interval.duration_minutes}</Table.Cell>
                                  <Table.Cell>{interval.incline}</Table.Cell>
                                  <Table.Cell>{interval.speed}</Table.Cell>
                                </Table.Row>
                              ))
                            )}
                          </Table.Body>
                        </Table.Root>
                      </Table.Cell>
                    </Table.Row>
                  </Fragment>
                );
              })
            )}
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
    </Box>
  );
};
