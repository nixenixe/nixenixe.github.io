import { toaster } from "@/components/ui/toaster-store";
import { Group, Input, Button, Field } from "@chakra-ui/react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { addTodo } from "./server";

type AddTaskForm = {
  title: string;
  duration_minutes: number;
};

interface AddTaskProps {
  refreshTasks: () => Promise<void>;
}

export const AddTask = ({ refreshTasks }: AddTaskProps) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddTaskForm>();

  const onSubmit: SubmitHandler<AddTaskForm> = async (data) => {
    const result = await addTodo(data.title.trim(), data.duration_minutes).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({
        title: "Couldn't add task. Please try again later.",
        type: "error",
      });
      return;
    }
    reset();
    document.getElementById("task-description-id")?.focus();
    await refreshTasks().catch(() => {
      toaster.create({ title: "Task added, but couldn't reload tasks.", type: "error" });
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Group attached w="full" alignItems="start" marginTop="4">
        <Field.Root invalid={!!errors.title}>
          <Field.Label hidden>Task</Field.Label>
          <Input
            placeholder="Task"
            readOnly={isSubmitting}
            {...register("title", {
              validate: (value) => !!value.trim() || "This field is required",
            })}
            id="task-description-id"
            borderRadius="4px 0 0 4px"
          />
          {errors.title && (
            <Field.ErrorText>
              {" "}
              <Field.ErrorIcon />
              {errors.title.message}
            </Field.ErrorText>
          )}
        </Field.Root>
        <Field.Root w="40%" invalid={!!errors.duration_minutes}>
          <Field.Label hidden>Duration in minutes</Field.Label>
          <Input
            placeholder="Time"
            readOnly={isSubmitting}
            {...register("duration_minutes", {
              required: true,
              valueAsNumber: true,
              validate: (value) => (Number.isInteger(value) && value >= 0) || "Enter a non-negative whole number of minutes",
            })}
            type="number"
            min={0}
            step={1}
            borderRadius="0"
          />
          {errors.duration_minutes && (
            <Field.ErrorText>
              {" "}
              <Field.ErrorIcon />
              {errors.duration_minutes.message || "This field is required"}
            </Field.ErrorText>
          )}
        </Field.Root>
        <Button loading={isSubmitting} disabled={isSubmitting} type="submit">
          Add
        </Button>
      </Group>
    </form>
  );
};
