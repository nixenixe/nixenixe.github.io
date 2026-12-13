import { Message } from "@/components/Message";
import { toaster } from "@/components/ui/toaster-store";
import type { FetchResultWithData } from "@/types";
import {
  Button,
  Checkbox,
  CloseButton,
  Dialog,
  Field,
  Fieldset,
  HStack,
  IconButton,
  Input,
  NativeSelect,
  Popover,
  Portal,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import moment from "moment";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { LuArchive, LuPencil, LuPlus } from "react-icons/lu";
import { formatDateForApi } from "../Dashboard/server";
import { DeleteChorePopover } from "./DeleteChorePopover";
import {
  createChore,
  getActiveScheduleRule,
  getChoreCategories,
  getLatestScheduleRule,
  setChoreArchived,
  updateChore,
  updateCompletionBasedChoreSchedule,
  updateFixedChoreSchedule,
} from "./server";
import {
  recurrenceLabels,
  type ChoreCategory,
  type ChoreIntervalUnit,
  type ChoreRecurrenceType,
  type ChoreScheduleRule,
  type ChoreWithDetails,
  type CreateChoreInput,
  type Weekday,
} from "./types";

interface AddChoreDialogProps {
  onAdded: () => void;
  chore?: ChoreWithDetails;
  quickOneOffAdd?: string;
}

type ChoreForm = {
  name: string;
  description: string;
  category_id: string;
  duration_minutes: number;
  start_date: string;
  recurrence_type: ChoreRecurrenceType;
  interval_value: number;
  interval_unit: ChoreIntervalUnit;
  weekdays: Weekday[];
};

const intervalLabels: Record<ChoreIntervalUnit, string> = {
  DAYS: "Days",
  WEEKS: "Weeks",
  MONTHS: "Months",
  YEARS: "Years",
};

const weekdays: { value: Weekday; label: string }[] = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

const defaultValues = (
  chore?: ChoreWithDetails,
  quickOneOffAdd?: string,
): ChoreForm => {
  const rule = chore ? getLatestScheduleRule(chore) : null;
  return {
    name: chore?.name ?? "",
    description: chore?.description ?? "",
    category_id: chore?.category_id ?? "",
    duration_minutes: chore?.duration_minutes ?? 15,
    start_date: rule?.start_date ?? quickOneOffAdd ?? formatDateForApi(),
    recurrence_type:
      chore?.recurrence_type ?? (quickOneOffAdd ? "ONE_OFF" : "FIXED"),
    interval_value: chore ? (rule?.interval_value ?? NaN) : 1,
    interval_unit: rule?.interval_unit ?? "WEEKS",
    weekdays: rule ? [...rule.weekdays] : [],
  };
};

function formatSchedule(rule: ChoreScheduleRule) {
  const days =
    rule.recurrence_type === "FIXED" && rule.interval_unit === "WEEKS"
      ? weekdays
          .filter(({ value }) => rule.weekdays.includes(value))
          .map(({ label }) => label)
          .join(", ")
      : "";
  return `Every ${rule.interval_value} ${rule.interval_unit?.toLowerCase()}${days ? ` on ${days}` : ""}`;
}

export const AddChoreDialog = ({
  onAdded,
  chore,
  quickOneOffAdd,
}: AddChoreDialogProps) => {
  const [open, setOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasSavedDetails, setHasSavedDetails] = useState(false);
  const [categories, setCategories] = useState<FetchResultWithData<
    ChoreCategory[]
  > | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const {
    register,
    control,
    handleSubmit,
    reset,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ChoreForm>({
    defaultValues: defaultValues(chore, quickOneOffAdd),
  });
  const isBusy = isSubmitting || isArchiving || isDeleting;
  const canArchive =
    chore && !chore.archived && chore.recurrence_type !== "ONE_OFF";
  const recurrenceType = useWatch({ control, name: "recurrence_type" });
  const intervalUnit = useWatch({ control, name: "interval_unit" });
  const isWeekly = recurrenceType === "FIXED" && intervalUnit === "WEEKS";
  const latestRule = chore ? getLatestScheduleRule(chore) : null;
  const activeRule = chore ? getActiveScheduleRule(chore) : null;
  const missingRule = !!chore && !latestRule;
  const scheduleError = `Couldn't load the ${chore?.recurrence_type === "COMPLETION_BASED" ? "completion-based" : "fixed"} schedule. Please reload chores and try again.`;

  useEffect(() => {
    if (!open) return;
    let active = true;
    getChoreCategories().then(
      (result) => {
        if (active) setCategories(result);
      },
      () => {
        if (active) setCategories("ERROR");
      },
    );
    return () => {
      active = false;
    };
  }, [open, loadAttempt]);

  const onSubmit = async (values: ChoreForm) => {
    const details = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      category_id:
        chore && !Array.isArray(categories)
          ? chore.category_id
          : values.category_id || null,
      duration_minutes: values.duration_minutes,
    };
    const choreValues = { ...details, start_date: values.start_date };
    let input: CreateChoreInput;
    if (values.recurrence_type === "ONE_OFF") {
      input = { ...choreValues, recurrence_type: "ONE_OFF" };
    } else if (values.recurrence_type === "COMPLETION_BASED") {
      input = {
        ...choreValues,
        recurrence_type: "COMPLETION_BASED",
        interval_value: values.interval_value,
        interval_unit: values.interval_unit,
      };
    } else if (values.interval_unit === "WEEKS") {
      input = {
        ...choreValues,
        recurrence_type: "FIXED",
        interval_value: values.interval_value,
        interval_unit: "WEEKS",
        weekdays: values.weekdays,
      };
    } else if (values.interval_unit === "DAYS") {
      input = {
        ...choreValues,
        recurrence_type: "FIXED",
        interval_value: values.interval_value,
        interval_unit: "DAYS",
      };
    } else {
      setError("interval_unit", {
        type: "validate",
        message: "Fixed schedules support days or weeks only",
      });
      return;
    }

    if (chore) {
      if (
        input.recurrence_type === "ONE_OFF" ||
        input.recurrence_type !== chore.recurrence_type ||
        !latestRule
      ) {
        toaster.create({ title: scheduleError, type: "error" });
        return;
      }
      const result = await updateChore(chore.id, details).catch(
        () => "ERROR" as const,
      );
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't update chore. Please try again later.",
          type: "error",
        });
        return;
      }
      setHasSavedDetails(true);
      const scheduleChanged =
        input.interval_value !== latestRule.interval_value ||
        input.interval_unit !== latestRule.interval_unit ||
        (input.recurrence_type === "FIXED" &&
          input.interval_unit === "WEEKS" &&
          (input.weekdays.length !== latestRule.weekdays.length ||
            input.weekdays.some((day) => !latestRule.weekdays.includes(day))));
      if (scheduleChanged) {
        const scheduleResult = await (
          input.recurrence_type === "COMPLETION_BASED"
            ? updateCompletionBasedChoreSchedule(chore.id, {
                interval_value: input.interval_value,
                interval_unit: input.interval_unit,
              })
            : updateFixedChoreSchedule(
                chore.id,
                input.interval_unit === "WEEKS"
                  ? {
                      interval_value: input.interval_value,
                      interval_unit: "WEEKS",
                      weekdays: input.weekdays,
                    }
                  : {
                      interval_value: input.interval_value,
                      interval_unit: "DAYS",
                    },
              )
        ).catch(() => "ERROR" as const);
        if (scheduleResult === "ERROR") {
          toaster.create({
            title:
              "Chore details were saved, but the schedule couldn't be updated. Please retry.",
            type: "error",
          });
          return;
        }
      }
      setHasSavedDetails(false);
      reset(defaultValues(chore, quickOneOffAdd));
      setOpen(false);
      toaster.create({ title: "Chore updated successfully.", type: "success" });
      onAdded();
      return;
    }

    const result = await createChore(input).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({
        title: "Couldn't add chore. Please try again later.",
        type: "error",
      });
      return;
    }
    reset(defaultValues(undefined, quickOneOffAdd));
    setOpen(false);
    toaster.create({ title: "Chore added successfully.", type: "success" });
    onAdded();
  };

  const onArchive = async (id: string) => {
    setIsArchiving(true);
    try {
      const result = await setChoreArchived(id, true).catch(
        () => "ERROR" as const,
      );
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't archive chore. Please try again.",
          type: "error",
        });
        return;
      }
      setArchiveOpen(false);
      setHasSavedDetails(false);
      setOpen(false);
      toaster.create({ title: "Chore archived.", type: "success" });
      onAdded();
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isBusy) return;
        setArchiveOpen(false);
        reset(defaultValues(chore, quickOneOffAdd));
        if (open) setCategories(null);
        setOpen(open);
        if (!open && hasSavedDetails) onAdded();
        setHasSavedDetails(false);
      }}
      closeOnEscape={!isBusy}
      closeOnInteractOutside={!isBusy}
      placement="center"
      scrollBehavior="inside"
    >
      <Dialog.Trigger asChild>
        <IconButton
          type="button"
          variant={chore || quickOneOffAdd ? "ghost" : "solid"}
          size={chore ? "sm" : quickOneOffAdd ? "xs" : "md"}
          aria-label={chore ? `Edit ${chore.name}` : "Add chore"}
          title={chore ? "Edit chore" : "Add chore"}
          disabled={isSubmitting}
          position={quickOneOffAdd ? "absolute" : undefined}
          bottom={quickOneOffAdd ? "1" : undefined}
          right={quickOneOffAdd ? "7" : undefined}
          boxSize={quickOneOffAdd ? "6" : undefined}
          minW={quickOneOffAdd ? "6" : undefined}
          padding={quickOneOffAdd ? "0" : undefined}
          _icon={quickOneOffAdd ? { boxSize: "3" } : undefined}
          opacity={quickOneOffAdd ? "0" : undefined}
          _groupHover={quickOneOffAdd ? { opacity: 1 } : undefined}
          _focusVisible={quickOneOffAdd ? { opacity: 1 } : undefined}
        >
          {chore ? (
            <LuPencil aria-hidden="true" />
          ) : (
            <LuPlus aria-hidden="true" />
          )}
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form
              noValidate
              onSubmit={
                archiveOpen || isArchiving || isDeleting
                  ? (event) => event.preventDefault()
                  : handleSubmit(onSubmit)
              }
            >
              <Dialog.Header>
                <Dialog.Title>
                  {chore ? "Edit chore" : "Add chore"}
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body inert={isArchiving || isDeleting}>
                <VStack align="stretch" gap="4">
                  {chore && (
                    <>
                      <Message type="info">
                        {chore.recurrence_type === "FIXED"
                          ? "Schedule changes take effect from the following week. Detail changes apply immediately."
                          : "Recurrence intervals are measured from completion. Detail changes apply immediately."}
                      </Message>
                      {missingRule ? (
                        <Message type="error">{scheduleError}</Message>
                      ) : (
                        <>
                          <Text fontSize="sm">
                            Current schedule:{" "}
                            {activeRule
                              ? formatSchedule(activeRule)
                              : "Not yet active"}
                          </Text>
                          {latestRule && latestRule.id !== activeRule?.id && (
                            <Text fontSize="sm">
                              Upcoming schedule from {latestRule.effective_from}
                              : {formatSchedule(latestRule)}
                            </Text>
                          )}
                        </>
                      )}
                      {hasSavedDetails && (
                        <Message type="warning">
                          Chore details have been saved. The schedule has not
                          been updated; retry saving or cancel to keep the
                          existing schedule.
                        </Message>
                      )}
                    </>
                  )}
                  <Field.Root invalid={!!errors.name} required>
                    <Field.Label>Name</Field.Label>
                    <Input
                      disabled={isSubmitting}
                      autoComplete="off"
                      data-1p-ignore="true"
                      data-lpignore="true"
                      data-bwignore="true"
                      {...register("name", {
                        validate: (value) =>
                          !!value.trim() || "Name is required",
                      })}
                    />
                    <Field.ErrorText>{errors.name?.message}</Field.ErrorText>
                  </Field.Root>
                  <Field.Root invalid={!!errors.category_id}>
                    <Field.Label>Category</Field.Label>
                    <NativeSelect.Root
                      disabled={isSubmitting || !Array.isArray(categories)}
                    >
                      <NativeSelect.Field
                        {...register("category_id", {
                          validate: (value) =>
                            !value ||
                            (chore && value === chore.category_id) ||
                            (Array.isArray(categories) &&
                              categories.some(
                                (category) => category.id === value,
                              )) ||
                            "Select an available category",
                        })}
                      >
                        <option value="">No category</option>
                        {!Array.isArray(categories) &&
                          chore?.chore_categories && (
                            <option value={chore.chore_categories.id}>
                              {chore.chore_categories.name}
                            </option>
                          )}
                        {Array.isArray(categories) &&
                          categories.map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                      </NativeSelect.Field>
                      <NativeSelect.Indicator />
                    </NativeSelect.Root>
                    <Field.ErrorText>
                      {errors.category_id?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  {categories === null ? (
                    <Text role="status" fontSize="sm" color="fg.muted">
                      Loading categories...
                    </Text>
                  ) : categories === "ERROR" ? (
                    <Message
                      type="error"
                      onRetry={() => {
                        setCategories(null);
                        setLoadAttempt((attempt) => attempt + 1);
                      }}
                    >
                      {chore
                        ? "Couldn't load categories. The existing category will be kept."
                        : "Couldn't load categories. You can still add an uncategorized chore."}
                    </Message>
                  ) : null}
                  <Field.Root invalid={!!errors.duration_minutes} required>
                    <Field.Label>Estimated duration (minutes)</Field.Label>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      disabled={isSubmitting}
                      {...register("duration_minutes", {
                        valueAsNumber: true,
                        validate: (value) =>
                          (Number.isInteger(value) && value >= 0) ||
                          "Duration must be a non-negative whole number",
                      })}
                    />
                    <Field.ErrorText>
                      {errors.duration_minutes?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Description</Field.Label>
                    <Textarea
                      disabled={isSubmitting}
                      {...register("description")}
                    />
                  </Field.Root>
                  {!chore && (
                    <Field.Root invalid={!!errors.recurrence_type} required>
                      <Field.Label>Recurrence type</Field.Label>
                      <NativeSelect.Root disabled={isSubmitting}>
                        <NativeSelect.Field
                          {...register("recurrence_type", {
                            validate: (value) =>
                              Object.hasOwn(recurrenceLabels, value) ||
                              "Select a recurrence type",
                            onChange: () => {
                              if (
                                getValues("recurrence_type") === "FIXED" &&
                                !["DAYS", "WEEKS"].includes(
                                  getValues("interval_unit"),
                                )
                              ) {
                                setValue("interval_unit", "DAYS");
                              }
                              clearErrors([
                                "interval_value",
                                "interval_unit",
                                "weekdays",
                              ]);
                            },
                          })}
                        >
                          {Object.entries(recurrenceLabels).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        </NativeSelect.Field>
                        <NativeSelect.Indicator />
                      </NativeSelect.Root>
                      <Field.ErrorText>
                        {errors.recurrence_type?.message}
                      </Field.ErrorText>
                    </Field.Root>
                  )}
                  {!chore && (
                    <Field.Root invalid={!!errors.start_date} required>
                      <Field.Label>
                        {recurrenceType === "COMPLETION_BASED"
                          ? "First due date"
                          : "Start date"}
                      </Field.Label>
                      <Input
                        type="date"
                        disabled={isSubmitting}
                        {...register("start_date", {
                          validate: (value) =>
                            moment(value, "YYYY-MM-DD", true).isValid() ||
                            "Enter a valid date",
                        })}
                      />
                      <Field.ErrorText>
                        {errors.start_date?.message}
                      </Field.ErrorText>
                    </Field.Root>
                  )}
                  {recurrenceType !== "ONE_OFF" && (
                    <HStack align="start" gap="3">
                      <Field.Root invalid={!!errors.interval_value} required>
                        <Field.Label>Repeat every</Field.Label>
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          disabled={isSubmitting}
                          {...register("interval_value", {
                            valueAsNumber: true,
                            validate: (value) =>
                              getValues("recurrence_type") === "ONE_OFF" ||
                              (Number.isInteger(value) && value > 0) ||
                              "Interval must be a positive whole number",
                          })}
                        />
                        <Field.ErrorText>
                          {errors.interval_value?.message}
                        </Field.ErrorText>
                      </Field.Root>
                      <Field.Root invalid={!!errors.interval_unit} required>
                        <Field.Label>Interval unit</Field.Label>
                        <NativeSelect.Root disabled={isSubmitting}>
                          <NativeSelect.Field
                            {...register("interval_unit", {
                              validate: (value) =>
                                getValues("recurrence_type") === "ONE_OFF" ||
                                (Object.hasOwn(intervalLabels, value) &&
                                  (getValues("recurrence_type") !== "FIXED" ||
                                    value === "DAYS" ||
                                    value === "WEEKS")) ||
                                "Select a supported interval unit",
                              onChange: () => clearErrors("weekdays"),
                            })}
                          >
                            {Object.entries(intervalLabels)
                              .filter(
                                ([value]) =>
                                  recurrenceType !== "FIXED" ||
                                  value === "DAYS" ||
                                  value === "WEEKS",
                              )
                              .map(([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ))}
                          </NativeSelect.Field>
                          <NativeSelect.Indicator />
                        </NativeSelect.Root>
                        <Field.ErrorText>
                          {errors.interval_unit?.message}
                        </Field.ErrorText>
                      </Field.Root>
                    </HStack>
                  )}
                  {isWeekly && (
                    <Fieldset.Root invalid={!!errors.weekdays}>
                      <Fieldset.Legend>Weekdays</Fieldset.Legend>
                      <Controller
                        name="weekdays"
                        control={control}
                        rules={{
                          validate: (value) =>
                            getValues("recurrence_type") !== "FIXED" ||
                            getValues("interval_unit") !== "WEEKS" ||
                            value.length > 0 ||
                            "Select at least one weekday",
                        }}
                        render={({ field }) => (
                          <HStack wrap="wrap" gap="3">
                            {weekdays.map(({ value, label }, index) => (
                              <Checkbox.Root
                                key={value}
                                checked={field.value.includes(value)}
                                disabled={isSubmitting}
                                onCheckedChange={({ checked }) =>
                                  field.onChange(
                                    checked === true
                                      ? [...field.value, value].sort(
                                          (a, b) => a - b,
                                        )
                                      : field.value.filter(
                                          (day) => day !== value,
                                        ),
                                  )
                                }
                              >
                                <Checkbox.HiddenInput
                                  ref={index === 0 ? field.ref : undefined}
                                  onBlur={field.onBlur}
                                />
                                <Checkbox.Control />
                                <Checkbox.Label>{label}</Checkbox.Label>
                              </Checkbox.Root>
                            ))}
                          </HStack>
                        )}
                      />
                      <Fieldset.ErrorText>
                        {errors.weekdays?.message}
                      </Fieldset.ErrorText>
                    </Fieldset.Root>
                  )}
                </VStack>
              </Dialog.Body>
              <Dialog.Footer flexWrap="wrap">
                {chore && (
                  <HStack marginEnd="auto" flexWrap="wrap">
                    {canArchive && (
                      <Popover.Root
                        open={archiveOpen}
                        onOpenChange={({ open }) => {
                          if (!isBusy) setArchiveOpen(open);
                        }}
                        positioning={{
                          placement: "top-start",
                          strategy: "fixed",
                          hideWhenDetached: true,
                        }}
                        closeOnEscape={!isArchiving}
                        closeOnInteractOutside={!isArchiving}
                        lazyMount
                        unmountOnExit
                      >
                        <Popover.Trigger asChild>
                          <IconButton
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label="Archive chore"
                            title="Archive chore"
                            disabled={isBusy}
                          >
                            <LuArchive aria-hidden="true" />
                          </IconButton>
                        </Popover.Trigger>
                        <Popover.Positioner>
                          <Popover.Content>
                            <Popover.Arrow />
                            <Popover.Body>
                              <Popover.Title fontWeight="bold">
                                Archive chore?
                              </Popover.Title>
                              <Popover.Description>
                                This hides the chore from the active list and
                                calendar while keeping its completion history.
                                Unsaved edits will be discarded.
                              </Popover.Description>
                              <HStack justify="end" marginTop="4">
                                <Popover.CloseTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={isArchiving}
                                  >
                                    Cancel
                                  </Button>
                                </Popover.CloseTrigger>
                                <Button
                                  type="button"
                                  size="sm"
                                  loading={isArchiving}
                                  disabled={isArchiving}
                                  onClick={() => onArchive(chore.id)}
                                >
                                  Archive
                                </Button>
                              </HStack>
                            </Popover.Body>
                          </Popover.Content>
                        </Popover.Positioner>
                      </Popover.Root>
                    )}
                    {open && (
                      <DeleteChorePopover
                        chore={chore}
                        insideDialog
                        disabled={isSubmitting || archiveOpen || isArchiving}
                        onDeletingChange={setIsDeleting}
                        onDeleted={() => {
                          setHasSavedDetails(false);
                          setOpen(false);
                          onAdded();
                        }}
                      />
                    )}
                  </HStack>
                )}
                <Dialog.ActionTrigger asChild>
                  <Button type="button" variant="outline" disabled={isBusy}>
                    Cancel
                  </Button>
                </Dialog.ActionTrigger>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={isBusy || archiveOpen || missingRule}
                >
                  {chore ? "Save" : "Add chore"}
                </Button>
              </Dialog.Footer>
            </form>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={isBusy} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
