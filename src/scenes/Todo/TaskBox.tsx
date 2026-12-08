import {
  Box,
  Checkbox,
  Editable,
  HStack,
  IconButton,
  Spinner,
} from "@chakra-ui/react";
import { MdDelete } from "react-icons/md";
import type { Task } from "./types";
import { toaster } from "@/components/ui/toaster-store";
import { deleteTodo, updateTodoValues } from "./server";
import { useState } from "react";

interface TaskBoxProps {
  task: Task;
  refreshTasks: () => Promise<void>;
}
export const TaskBox = ({ task, refreshTasks }: TaskBoxProps) => {
  const [deleteLoading, setDeleteLoading] = useState<boolean>(false);
  const [updateLoading, setUpdateLoading] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>(task.title);
  const [newDuration, setNewDuration] = useState(String(task.duration_minutes));
  const busy = deleteLoading || updateLoading;

  const changeTaskValue = async (newValues: Task) => {
    if (!newValues.title.trim() || !Number.isInteger(newValues.duration_minutes) || newValues.duration_minutes < 0) {
      toaster.create({ title: "Enter a task name and a non-negative whole number of minutes.", type: "error" });
      return;
    }
    setUpdateLoading(true);
    try {
      const result = await updateTodoValues(task.id, { ...newValues, title: newValues.title.trim() }).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't update task. Please try again later.",
          type: "error",
        });
        return;
      }
      setNewTitle(newValues.title.trim());
      setNewDuration(String(newValues.duration_minutes));
      await refreshTasks().catch(() => {
        toaster.create({ title: "Task saved, but couldn't reload tasks.", type: "error" });
      });
    } finally {
      setUpdateLoading(false);
    }
  };

  const deleteTask = async () => {
    setDeleteLoading(true);
    try {
      const result = await deleteTodo(task.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ type: "error", title: "Error deleting task" });
        return;
      }
      await refreshTasks().catch(() => {
        toaster.create({ title: "Task deleted, but couldn't reload tasks.", type: "error" });
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <Box
      borderColor="colorPalette.border"
      borderWidth="1px"
      borderRadius="md"
      padding="4"
      backgroundColor={task.completed ? "colorPalette.subtle" : "bg.panel"}
      position="relative"
    >
      <HStack w="full">
        <Checkbox.Root
          flexShrink="0"
          checked={task.completed}
          disabled={busy}
          aria-label={`Mark ${task.title} as ${task.completed ? "incomplete" : "complete"}`}
          onCheckedChange={({ checked }) =>
            changeTaskValue({ ...task, completed: checked === true })
          }
        >
          <Checkbox.HiddenInput />
          <Checkbox.Control />
          <Checkbox.Label>{""}</Checkbox.Label>
        </Checkbox.Root>
        <HStack
          gap="4"
          justifyContent="space-between"
          flex="1"
          minW="0"
          paddingRight="4"
        >
          <Editable.Root
            flex="1"
            minW="0"
            value={newTitle}
            disabled={busy}
            onValueChange={(e) => setNewTitle(e.value)}
            onValueCommit={({ value }) => changeTaskValue({ ...task, title: value })}
          >
            <Editable.Preview whiteSpace="normal" overflowWrap="anywhere" />
            <Editable.Input minW="0" aria-label="Task name" />
          </Editable.Root>
          <Editable.Root
            width="4.5rem"
            minW="0"
            flexShrink="0"
            value={newDuration}
            disabled={busy}
            onValueChange={(e) => setNewDuration(e.value)}
            onValueCommit={({ value }) =>
              changeTaskValue({ ...task, duration_minutes: value.trim() ? Number(value) : NaN })
            }
            justifyContent="end"
          >
            <Editable.Preview
              maxW="full"
              whiteSpace="nowrap"
              overflow="hidden"
              textOverflow="ellipsis"
              title={`${newDuration} minutes`}
            />
            <Editable.Input minW="0" type="number" min={0} step={1} aria-label="Duration in minutes" />
          </Editable.Root>
        </HStack>
        {updateLoading && <Spinner size="sm" role="status" aria-label="Saving task" flexShrink="0" />}
        <IconButton
          type="button"
          aria-label={`Delete ${task.title}`}
          variant="subtle"
          onClick={deleteTask}
          loading={deleteLoading}
          disabled={busy}
          size="sm"
          flexShrink="0"
        >
          <MdDelete aria-hidden="true" />
        </IconButton>
      </HStack>
    </Box>
  );
};
