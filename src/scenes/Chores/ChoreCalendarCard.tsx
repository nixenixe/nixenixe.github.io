import { toaster } from "@/components/ui/toaster-store";
import { Badge, Box, Button, DatePicker, Heading, HStack, Icon, IconButton, parseDate, Popover, Portal, Text, VStack, type DateValue } from "@chakra-ui/react";
import { PointerSensor } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import moment from "moment";
import { useState, type ReactNode } from "react";
import { LuCalendarClock, LuCheck, LuEllipsis, LuSkipForward, LuUndo2 } from "react-icons/lu";
import { recurrenceIcons, recurrencePalettes } from "./recurrenceIcons";
import { completeChore, rescheduleChore, skipChore, undoChoreCompletion, undoChoreSkip, updateChoreCompletionDate } from "./server";
import { recurrenceLabels, type ChoreCalendarItem } from "./types";

function SortableCard({ item, index, disabled, dragOnly, children }: {
  item: ChoreCalendarItem;
  index: number;
  disabled: boolean;
  dragOnly: boolean;
  children: (sorting: ReturnType<typeof useSortable>) => ReactNode;
}) {
  const sorting = useSortable({
    id: item.id,
    index,
    group: item.display_date,
    data: { date: item.display_date },
    type: "chore-occurrence",
    accept: "chore-occurrence",
    disabled: dragOnly ? { draggable: disabled, droppable: true } : disabled,
    sensors: [PointerSensor],
    // Keep dnd-kit's drag feedback; the calendar previews ordering separately.
    plugins: [],
  });
  return children(sorting);
}

export const ChoreCalendarCard = ({ item, categoryColor, onCompleted, disabled = false, showDates = false, readOnly = false, sortableIndex, dragOffset, onReorder, onMoveDay, onMoveToToday }: {
  item: ChoreCalendarItem;
  categoryColor?: string;
  disabled?: boolean;
  showDates?: boolean;
  sortableIndex?: number;
  dragOffset?: string;
  onReorder?: (direction: -1 | 1) => void;
  onMoveDay?: (direction: -1 | 1) => void;
  onMoveToToday?: () => void;
} & (
  | { readOnly: true; onCompleted?: never }
  | { readOnly?: false; onCompleted: () => void }
)) => {
  const [pendingAction, setPendingAction] = useState<"save" | "undo" | "skip" | "reschedule" | null>(null);
  const isSaving = pendingAction !== null || disabled;
  const [open, setOpen] = useState(false);
  const [skipOpen, setSkipOpen] = useState(false);
  const today = moment().format("YYYY-MM-DD");
  const isCompleted = item.status === "COMPLETED";
  const isSkipped = item.status === "SKIPPED";
  const defaultCompletionDate = isCompleted ? item.completed_date ?? "" : today;
  const [completionDate, setCompletionDate] = useState(defaultCompletionDate);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [plannedDate, setPlannedDate] = useState(item.planned_date);
  const isFuture = item.display_date > today;
  const fixedWeekStart = moment(item.due_date, "YYYY-MM-DD").startOf("isoWeek").format("YYYY-MM-DD");
  const fixedWeekEnd = moment(item.due_date, "YYYY-MM-DD").endOf("isoWeek").format("YYYY-MM-DD");
  const isOutsideFixedWeek = (date: string) => item.recurrence_type === "FIXED"
    && (date < fixedWeekStart || date > fixedWeekEnd);
  const isValidCompletionDate = (date: string) => moment(date, "YYYY-MM-DD", true).isValid()
    && date <= today && !isOutsideFixedWeek(date);
  const canConfirm = isValidCompletionDate(completionDate);
  const hasValidPlannedDate = moment(plannedDate, "YYYY-MM-DD", true).isValid();
  const canReschedule = hasValidPlannedDate && plannedDate !== item.planned_date;
  const RecurrenceIcon = recurrenceIcons[item.recurrence_type];

  const onComplete = async (date: string) => {
    if (!isValidCompletionDate(date)) {
      toaster.create({ title: "Choose a valid completion date on or before today, within the original week for fixed chores.", type: "error" });
      return;
    }
    setPendingAction("save");
    try {
      const save = isCompleted ? updateChoreCompletionDate : completeChore;
      const result = await save(item.id, date).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: isCompleted ? "Couldn't update completion date. Please try again later." : "Couldn't complete chore. Please try again later.",
          type: "error",
        });
        return;
      }
      setOpen(false);
      toaster.create({
        title: isCompleted ? "Completion date updated successfully." : "Chore completed successfully.",
        type: "success",
      });
      onCompleted?.();
    } finally {
      setPendingAction(null);
    }
  };

  const onUndo = async () => {
    setPendingAction("undo");
    try {
      const result = await undoChoreCompletion(item.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't undo completion. Please try again later.", type: "error" });
        return;
      }
      setOpen(false);
      toaster.create({ title: "Completion undone successfully.", type: "success" });
      onCompleted?.();
    } finally {
      setPendingAction(null);
    }
  };

  const onReschedule = async () => {
    if (!canReschedule) {
      toaster.create({
        title: "Choose a valid, different planned date.",
        type: "error",
      });
      return;
    }
    setPendingAction("reschedule");
    try {
      const result = await rescheduleChore(item.id, plannedDate).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't reschedule chore. Please try again.", type: "error" });
        return;
      }
      setRescheduleOpen(false);
      toaster.create({ title: "Chore rescheduled successfully.", type: "success" });
      onCompleted?.();
    } finally {
      setPendingAction(null);
    }
  };

  const completeButton = (
    <IconButton
      type="button"
      variant="ghost"
      size="xs"
      boxSize="6"
      minW="6"
      padding="0"
      flexShrink="0"
      aria-label={isCompleted ? `Completion actions for ${item.chore.name}` : `Mark ${item.chore.name} as done`}
      title={isCompleted ? "Undo completion or change date" : isFuture ? "Choose completion date" : `Mark done on ${item.display_date}`}
      loading={pendingAction === "save" || pendingAction === "undo"}
      disabled={isSaving}
      onClick={isCompleted || isFuture ? undefined : () => onComplete(item.display_date)}
    >
      {isCompleted ? <LuEllipsis aria-hidden="true" /> : <LuCheck aria-hidden="true" />}
    </IconButton>
  );

  const onSkip = async () => {
    setPendingAction("skip");
    try {
      const update = isSkipped ? undoChoreSkip : skipChore;
      const result = await update(item.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: isSkipped ? "Couldn't undo skip. Please try again later." : "Couldn't skip chore. Please try again later.",
          type: "error",
        });
        return;
      }
      setOpen(false);
      setSkipOpen(false);
      toaster.create({ title: isSkipped ? "Skip undone successfully." : "Chore skipped successfully.", type: "success" });
      onCompleted?.();
    } finally {
      setPendingAction(null);
    }
  };

  const skipButton = (
    <IconButton
      type="button"
      variant="ghost"
      size="xs"
      boxSize="6"
      minW="6"
      padding="0"
      flexShrink="0"
      aria-label={isSkipped ? `Undo skip for ${item.chore.name}` : `Skip ${item.chore.name}`}
      title={isSkipped ? "Undo skip" : "Skip chore"}
      loading={pendingAction === "skip"}
      disabled={isSaving}
    >
      {isSkipped ? <LuUndo2 aria-hidden="true" /> : <LuSkipForward aria-hidden="true" />}
    </IconButton>
  );

  const renderCard = (sorting?: ReturnType<typeof useSortable>) => (
    <Box
      as="li"
      ref={sorting?.ref}
      data-occurrence-id={item.id}
      aria-label={item.category ? `${item.chore.name}, category: ${item.category.name}` : item.chore.name}
      title={item.category?.name ?? "No category"}
    >
      {/* Keep the outer collision box stable while the visible card moves. */}
      <VStack
        align="stretch"
        gap="1"
        borderWidth={readOnly ? undefined : "1px"}
        borderLeftWidth={readOnly ? undefined : "4px"}
        borderLeftColor={readOnly ? undefined : categoryColor ?? "border"}
        borderRadius={readOnly ? undefined : "md"}
        padding={readOnly ? undefined : "2"}
        backgroundColor={readOnly ? undefined : "bg.panel"}
        opacity={sorting?.isDragSource ? 0.45 : item.status !== "PENDING" || item.is_vacation ? 0.6 : 1}
        overflowWrap="anywhere"
        transform={dragOffset ? `translateY(${dragOffset})` : undefined}
        transition={sorting ? "transform 120ms ease-out" : undefined}
        _motionReduce={{ transition: "none" }}
      >
        <Heading
          as="h3"
          size={readOnly ? "xs" : "sm"}
          display="flex"
          alignItems="start"
          gap="1"
          minW="0"
        >
          {sorting ? (
            <IconButton
              ref={sorting.handleRef}
              type="button"
              variant="ghost"
              size="xs"
              boxSize="6"
              minW="6"
              padding="0"
              flexShrink="0"
              color="colorPalette.fg"
              colorPalette={recurrencePalettes[item.recurrence_type]}
              _icon={{ boxSize: "5" }}
              cursor={isSaving ? "default" : "grab"}
              touchAction="none"
              aria-label={onMoveToToday ? `Move ${item.chore.name} into this week` : `Reorder ${item.chore.name}`}
              aria-description={recurrenceLabels[item.recurrence_type]}
              aria-keyshortcuts={onMoveToToday ? "Enter" : "ArrowUp ArrowDown ArrowLeft ArrowRight"}
              title={onMoveToToday
                ? "Drag into this week's calendar, or press Enter to move to today."
                : "Drag to reorder or change day. Use up/down keys to reorder and left/right keys to change day."}
              disabled={isSaving}
              onKeyDown={(event) => {
                if (!isSaving && onMoveToToday && event.key === "Enter") {
                  event.preventDefault();
                  onMoveToToday();
                } else if (!isSaving && !onMoveToToday && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
                  event.preventDefault();
                  onReorder?.(event.key === "ArrowUp" ? -1 : 1);
                } else if (!isSaving && !onMoveToToday && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
                  event.preventDefault();
                  onMoveDay?.(event.key === "ArrowLeft" ? -1 : 1);
                }
              }}
            >
              <RecurrenceIcon aria-hidden="true" />
            </IconButton>
          ) : (
            <Icon
              asChild
              boxSize={readOnly ? "4" : "5"}
              flexShrink="0"
              color="colorPalette.fg"
              colorPalette={recurrencePalettes[item.recurrence_type]}
              role="img"
              aria-hidden={false}
              aria-label={recurrenceLabels[item.recurrence_type]}
            >
              <RecurrenceIcon title={recurrenceLabels[item.recurrence_type]} />
            </Icon>
          )}
          <Box as="span" paddingTop="0.5">{item.chore.name}</Box>
        </Heading>
        {!readOnly && showDates && (
          <VStack align="stretch" gap="1" fontSize="xs" color="fg.muted">
            <Text>Due: <time dateTime={item.due_date}>{moment(item.due_date, "YYYY-MM-DD").format("D MMM YYYY")}</time></Text>
            <Text>Planned: <time dateTime={item.planned_date}>{moment(item.planned_date, "YYYY-MM-DD").format("D MMM YYYY")}</time></Text>
          </VStack>
        )}
        {!readOnly && (
          <HStack gap="1" wrap="wrap" paddingTop="1">
            {item.status === "COMPLETED" && <Badge colorPalette="green" size="xs">Completed</Badge>}
            {item.status === "SKIPPED" && <Badge size="xs">Skipped</Badge>}
            {item.is_expired
              ? <Badge colorPalette="orange" size="xs">Expired</Badge>
              : item.is_overdue && <Badge colorPalette="orange" size="xs">Overdue</Badge>}
            {item.is_vacation && <Badge size="xs">Vacation</Badge>}
            {item.planned_date !== item.due_date && <Badge size="xs">Rescheduled</Badge>}
          </HStack>
        )}
        {!readOnly && <HStack justifyContent="end" gap="1" wrap="wrap" paddingTop="1">
          <Badge borderRadius="full" backgroundColor="border.muted">{item.chore.duration_minutes}</Badge>
          {item.status === "PENDING" && item.recurrence_type !== "FIXED" && (
            <DatePicker.Root
              width="max-content"
              flexShrink="0"
              open={rescheduleOpen}
              onOpenChange={({ open }) => {
                if (!isSaving) {
                  if (open) {
                    setPlannedDate(item.planned_date);
                    setOpen(false);
                    setSkipOpen(false);
                  }
                  setRescheduleOpen(open);
                }
              }}
              value={hasValidPlannedDate ? [parseDate(plannedDate)] : []}
              onValueChange={({ value }) => setPlannedDate(value[0]?.toString() ?? "")}
              defaultFocusedValue={parseDate(hasValidPlannedDate ? plannedDate : item.due_date)}
              closeOnSelect={false}
              disabled={isSaving}
              startOfWeek={1}
              locale="en-GB"
              positioning={{ placement: "bottom-end", strategy: "fixed", hideWhenDetached: true }}
              lazyMount
              unmountOnExit
            >
              <DatePicker.Control>
                <DatePicker.Trigger asChild boxSize="6" minW="6" padding="0" flexShrink="0">
                  <IconButton
                    type="button"
                    variant="ghost"
                    size="xs"
                    boxSize="6"
                    minW="6"
                    padding="0"
                    flexShrink="0"
                    aria-label={`Reschedule ${item.chore.name}`}
                    title="Reschedule chore"
                    loading={pendingAction === "reschedule"}
                    disabled={isSaving}
                  >
                    <LuCalendarClock aria-hidden="true" />
                  </IconButton>
                </DatePicker.Trigger>
              </DatePicker.Control>
              <Portal>
                <DatePicker.Positioner>
                  <DatePicker.Content aria-label={`Reschedule date for ${item.chore.name}`}>
                    <Heading as="h4" size="sm">Reschedule chore</Heading>
                    <DatePicker.View view="day">
                      <DatePicker.Header />
                      <DatePicker.DayTable />
                    </DatePicker.View>
                    <DatePicker.View view="month">
                      <DatePicker.Header />
                      <DatePicker.MonthTable />
                    </DatePicker.View>
                    <DatePicker.View view="year">
                      <DatePicker.Header />
                      <DatePicker.YearTable />
                    </DatePicker.View>
                    <HStack justifyContent="end" marginTop="3">
                      <DatePicker.Context>
                        {(calendar) => (
                          <Button
                            type="button"
                            variant="subtle"
                            size="sm"
                            marginEnd="auto"
                            disabled={isSaving}
                            onClick={() => {
                              calendar.setView("day");
                              calendar.setFocusedValue(parseDate(moment().format("YYYY-MM-DD")));
                            }}
                          >
                            Today
                          </Button>
                        )}
                      </DatePicker.Context>
                      <Button type="button" variant="outline" size="sm" disabled={isSaving} onClick={() => setRescheduleOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="button" size="sm" loading={pendingAction === "reschedule"} disabled={isSaving || !canReschedule} onClick={onReschedule}>
                        Confirm
                      </Button>
                    </HStack>
                  </DatePicker.Content>
                </DatePicker.Positioner>
              </Portal>
            </DatePicker.Root>
          )}
          {item.recurrence_type !== "ONE_OFF" && (item.status === "PENDING" || isSkipped) && (
            <Popover.Root
              open={skipOpen}
              onOpenChange={({ open }) => {
                if (!isSaving) {
                  if (open) setRescheduleOpen(false);
                  setSkipOpen(open);
                }
              }}
              positioning={{ placement: "bottom-end", strategy: "fixed", hideWhenDetached: true }}
              closeOnEscape={!isSaving}
              closeOnInteractOutside={!isSaving}
              lazyMount
              unmountOnExit
            >
              <Popover.Trigger asChild>{skipButton}</Popover.Trigger>
              <Portal>
                <Popover.Positioner>
                  <Popover.Content>
                    <Popover.Arrow />
                    <Popover.Body>
                      <Popover.Title fontWeight="bold">{isSkipped ? "Undo skip?" : "Skip chore?"}</Popover.Title>
                      <Popover.Description>
                        {isSkipped ? `Restore "${item.chore.name}" as unfinished?` : `Skip "${item.chore.name}"?`}
                        {item.recurrence_type === "COMPLETION_BASED" && (isSkipped
                          ? " This removes the successor occurrence generated by this skip, including any rescheduling."
                          : " The next occurrence will be scheduled from this chore's planned date.")}
                      </Popover.Description>
                      <HStack justifyContent="end" marginTop="4">
                        <Button type="button" variant="outline" size="sm" disabled={isSaving} onClick={() => setSkipOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="button" size="sm" loading={pendingAction === "skip"} disabled={isSaving} onClick={onSkip}>
                          {isSkipped ? "Undo skip" : "Skip chore"}
                        </Button>
                      </HStack>
                    </Popover.Body>
                  </Popover.Content>
                </Popover.Positioner>
              </Portal>
            </Popover.Root>
          )}
          {(item.status === "PENDING" || isCompleted) && (isFuture || isCompleted ? (
            <DatePicker.Root
              width="max-content"
              flexShrink="0"
              open={open}
              onOpenChange={({ open }) => {
                if (!isSaving) {
                  if (open) {
                    setCompletionDate(defaultCompletionDate);
                    setRescheduleOpen(false);
                  }
                  setOpen(open);
                }
              }}
              value={canConfirm ? [parseDate(completionDate)] : []}
              onValueChange={({ value }) => setCompletionDate(value[0]?.toString() ?? "")}
              max={parseDate(today)}
              isDateUnavailable={(date: DateValue) => isOutsideFixedWeek(date.toString())}
              defaultFocusedValue={parseDate(canConfirm ? completionDate : today)}
              closeOnSelect={false}
              disabled={isSaving}
              startOfWeek={1}
              locale="en-GB"
              positioning={{ placement: "bottom-end", strategy: "fixed", hideWhenDetached: true }}
              lazyMount
              unmountOnExit
            >
              <DatePicker.Control>
                <DatePicker.Trigger asChild boxSize="6" minW="6" padding="0" flexShrink="0">
                  {completeButton}
                </DatePicker.Trigger>
              </DatePicker.Control>
              <Portal>
                <DatePicker.Positioner>
                  <DatePicker.Content aria-label={`Completion date for ${item.chore.name}`}>
                    <Heading as="h4" size="sm">{isCompleted ? "Edit completion" : "Completion date"}</Heading>
                    <Text fontSize="sm">Choose today or an earlier date.</Text>
                    {item.recurrence_type === "FIXED" && (
                      <Text fontSize="xs" color="fg.muted">
                        Fixed chores must be completed between {fixedWeekStart} and {fixedWeekEnd}.
                      </Text>
                    )}
                    <DatePicker.View view="day">
                      <DatePicker.Header />
                      <DatePicker.DayTable />
                    </DatePicker.View>
                    <DatePicker.View view="month">
                      <DatePicker.Header />
                      <DatePicker.MonthTable />
                    </DatePicker.View>
                    <DatePicker.View view="year">
                      <DatePicker.Header />
                      <DatePicker.YearTable />
                    </DatePicker.View>
                    {isCompleted && (
                      <Button type="button" variant="outline" size="sm" width="full" marginTop="3" loading={pendingAction === "undo"} disabled={isSaving} onClick={onUndo}>
                        Undo completion
                      </Button>
                    )}
                    <HStack justifyContent="end" marginTop="3">
                      <Button type="button" variant="outline" size="sm" disabled={isSaving} onClick={() => setOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="button" size="sm" loading={pendingAction === "save"} disabled={isSaving || !canConfirm} onClick={() => onComplete(completionDate)}>
                        {isCompleted ? "Save date" : "Confirm"}
                      </Button>
                    </HStack>
                  </DatePicker.Content>
                </DatePicker.Positioner>
              </Portal>
            </DatePicker.Root>
          ) : completeButton)}
        </HStack>}
      </VStack>
    </Box>
  );

  return !readOnly && sortableIndex !== undefined && item.status === "PENDING" ? (
    <SortableCard item={item} index={sortableIndex} disabled={isSaving} dragOnly={onMoveToToday !== undefined}>
      {renderCard}
    </SortableCard>
  ) : renderCard();
};
