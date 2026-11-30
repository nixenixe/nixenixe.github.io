import { toaster } from "@/components/ui/toaster-store";
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  HStack,
  IconButton,
  Input,
  Portal,
  VStack,
} from "@chakra-ui/react";
import { useState } from "react";
import { LuPencil } from "react-icons/lu";
import { useFieldArray, useForm, type SubmitHandler } from "react-hook-form";
import { createTreadmillWorkout, updateTreadmillWorkout } from "./serves";
import type { TreadmillIntervalInput, TreadmillWorkout, TreadmillWorkoutInput } from "./types";

interface WorkoutDialogProps {
  workout?: TreadmillWorkout;
  disabled?: boolean;
  refreshWorkouts: () => Promise<void>;
}

const intervalFields: {
  name: keyof TreadmillIntervalInput;
  label: string;
  min: number;
}[] = [
  { name: "duration_minutes", label: "Time (minutes)", min: 0 },
  { name: "incline", label: "Incline (%)", min: 0 },
  { name: "speed", label: "Speed (km/h)", min: 0 },
];

const newInterval = (): TreadmillIntervalInput => ({
  duration_minutes: 1,
  incline: 0,
  speed: 1,
});

const defaultValues = (workout?: TreadmillWorkout): TreadmillWorkoutInput => {
  if (workout) {
    return {
      workout_date: workout.workout_date,
      intervals: workout.treadmill_intervals.length > 0
        ? workout.treadmill_intervals.map(({ duration_minutes, incline, speed }) => ({
          duration_minutes,
          incline,
          speed,
        }))
        : [newInterval()],
    };
  }

  const today = new Date();
  return {
    workout_date: [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-"),
    intervals: [newInterval()],
  };
};

export const WorkoutDialog = ({ workout, disabled = false, refreshWorkouts }: WorkoutDialogProps) => {
  const [open, setOpen] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TreadmillWorkoutInput>({ defaultValues: defaultValues(workout) });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "intervals",
    rules: { minLength: 1 },
  });

  const onSubmit: SubmitHandler<TreadmillWorkoutInput> = async (values) => {
    const errorTitle = workout
      ? "Couldn't update workout. Please try again later."
      : "Couldn't add workout. Please try again later.";
    try {
      const result = workout
        ? await updateTreadmillWorkout(workout.id, values)
        : await createTreadmillWorkout(values);
      if (result === "ERROR") {
        toaster.create({
          title: errorTitle,
          type: "error",
        });
        return;
      }
    } catch {
      toaster.create({
        title: errorTitle,
        type: "error",
      });
      return;
    }

    setOpen(false);
    reset(defaultValues(workout));
    toaster.create({
      title: workout ? "Workout updated successfully." : "Workout added successfully.",
      type: "success",
    });
    await refreshWorkouts();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isSubmitting) return;
        setOpen(open);
        reset(defaultValues(workout));
      }}
      closeOnEscape={!isSubmitting}
      closeOnInteractOutside={!isSubmitting}
      placement="center"
      motionPreset="slide-in-bottom"
      size="lg"
      scrollBehavior="inside"
    >
      <Dialog.Trigger asChild>
        {workout ? (
          <IconButton
            aria-label={`Edit workout from ${workout.workout_date}`}
            title="Edit workout"
            variant="ghost"
            size="sm"
            disabled={disabled}
          >
            <LuPencil aria-hidden="true" />
          </IconButton>
        ) : (
          <Button>Add workout</Button>
        )}
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form noValidate onSubmit={handleSubmit(onSubmit)}>
              <Dialog.Header>
                <Dialog.Title>{workout ? "Edit workout" : "Add workout"}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body maxH="60vh" overflowY="auto">
                <VStack gap="4" align="stretch">
                  <Field.Root invalid={!!errors.workout_date} required>
                    <Field.Label>Workout date</Field.Label>
                    <Input
                      type="date"
                      disabled={isSubmitting}
                      {...register("workout_date", {
                        required: "Workout date is required",
                      })}
                    />
                    <Field.ErrorText>{errors.workout_date?.message}</Field.ErrorText>
                  </Field.Root>
                  {fields.map((interval, index) => (
                    <HStack key={interval.id} gap="3" align="start" wrap="wrap">
                      {intervalFields.map(({ name, label, min }) => (
                        <Field.Root
                          key={name}
                          invalid={!!errors.intervals?.[index]?.[name]}
                          required
                          flex="1"
                          minW="100px"
                        >
                          <Field.Label>{label}</Field.Label>
                          <Input
                            type="number"
                            aria-label={`Interval ${index + 1} ${label}`}
                            min={min}
                            step="any"
                            disabled={isSubmitting}
                            {...register(`intervals.${index}.${name}`, {
                              valueAsNumber: true,
                              validate: (value) =>
                                (Number.isFinite(value) &&
                                  (name === "incline"
                                    ? value >= min
                                    : value > 0)) ||
                                (name === "duration_minutes"
                                  ? "Time must be greater than zero"
                                  : name === "speed"
                                    ? "Speed must be greater than zero"
                                    : `${label} must be zero or greater`),
                            })}
                          />
                          <Field.ErrorText>
                            {errors.intervals?.[index]?.[name]?.message}
                          </Field.ErrorText>
                        </Field.Root>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        marginTop="7"
                        aria-label={`Remove interval ${index + 1}`}
                        disabled={isSubmitting || fields.length === 1}
                        onClick={() => {
                          if (fields.length > 1) remove(index);
                        }}
                      >
                        Remove
                      </Button>
                    </HStack>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    alignSelf="start"
                    disabled={isSubmitting}
                    onClick={() => append(newInterval())}
                  >
                    Add interval
                  </Button>
                </VStack>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button type="button" variant="outline" disabled={isSubmitting}>
                    Cancel
                  </Button>
                </Dialog.ActionTrigger>
                <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
                  {workout ? "Save changes" : "Add workout"}
                </Button>
              </Dialog.Footer>
            </form>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={isSubmitting} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
