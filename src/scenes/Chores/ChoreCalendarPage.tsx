import { WeekNavigation } from "@/components/WeekNavigation";
import { Message } from "@/components/Message";
import { toaster } from "@/components/ui/toaster-store";
import type { FetchResultWithData } from "@/types";
import {
  Badge,
  Box,
  Grid,
  Heading,
  HStack,
  IconButton,
  Spinner,
  Text,
  VisuallyHidden,
  VStack,
  type BoxProps,
} from "@chakra-ui/react";
import {
  DragDropProvider,
  useDroppable,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import moment from "moment";
import { useEffect, useState, type ReactNode } from "react";
import {
  LuListTodo,
  LuPanelRightClose,
  LuPanelRightOpen,
  LuTreePalm,
} from "react-icons/lu";
import { ChoreCalendarCard } from "./ChoreCalendarCard";
import { ChoreVacationDialog } from "./ChoreVacationDialog";
import { getCategoryColors } from "./categoryColor";
import {
  exportChoreDayToTodos,
  exportChoreWeekToTodos,
  getChoreCategories,
  getChoreVacationsForWeek,
  getChoreWeek,
  getOverdueChores,
  reorderChores,
  rescheduleChore,
} from "./server";
import type {
  ChoreCalendarItem,
  ChoreCategory,
  ChoreVacation,
  ChoreWeek,
} from "./types";
import { AddChoreDialog } from "./AddChoreDialog";
import { AddNoteDialog } from "./AddNoteDialog";

type ChoreDropPreview = { date: string; height: number } & (
  | { kind: "reorder"; from: number; to: number }
  | { kind: "append" }
);

function ChoreCalendarDay({
  date,
  disabled,
  ...props
}: BoxProps & { date: string; disabled: boolean }) {
  const { ref, isDropTarget } = useDroppable({
    id: `chore-day-${date}`,
    data: { date },
    accept: "chore-occurrence",
    collisionPriority: -1,
    disabled,
  });
  return (
    <Box
      {...props}
      ref={ref}
      outline={isDropTarget ? "2px solid" : undefined}
      outlineColor="colorPalette.focusRing"
    />
  );
}

export const ChoreCalendarPage = ({ tabs }: { tabs?: ReactNode } = {}) => {
  const [weekStart, setWeekStart] = useState(() => moment().startOf("isoWeek"));
  const [loadedWeek, setLoadedWeek] = useState<{
    start: string;
    attempt: number;
    data: ChoreWeek | null;
    failed: boolean;
  } | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [outstanding, setOutstanding] = useState<{
    attempt: number;
    data: ChoreCalendarItem[] | null;
    failed: boolean;
  } | null>(null);
  const [isUpdatingCalendar, setIsUpdatingCalendar] = useState(false);
  const [dropPreview, setDropPreview] = useState<ChoreDropPreview | null>(null);
  const [exportingScope, setExportingScope] = useState<string | null>(null);
  const [isOutstandingOpen, setIsOutstandingOpen] = useState(true);
  const [vacationWeek, setVacationWeek] = useState<{
    start: string;
    result: FetchResultWithData<ChoreVacation[]>;
  } | null>(null);
  const [vacationAttempt, setVacationAttempt] = useState(0);
  const [categories, setCategories] = useState<FetchResultWithData<
    ChoreCategory[]
  > | null>(null);
  const [categoryAttempt, setCategoryAttempt] = useState(0);
  const categoryColors = getCategoryColors(
    Array.isArray(categories) ? categories : [],
  );
  const weekDate = weekStart.format("YYYY-MM-DD");
  const weekEndDate = weekStart.clone().add(6, "days").format("YYYY-MM-DD");
  const vacations =
    vacationWeek?.start === weekDate ? vacationWeek.result : null;
  const selectedWeek = loadedWeek?.start === weekDate ? loadedWeek : null;
  const result = selectedWeek?.data ?? null;
  const isWeekLoading =
    selectedWeek === null || selectedWeek.attempt !== loadAttempt;
  const isOutstandingLoading =
    outstanding === null || outstanding.attempt !== loadAttempt;
  const isLoading =
    isWeekLoading ||
    isOutstandingLoading ||
    isUpdatingCalendar ||
    exportingScope !== null;
  const hasError = !isWeekLoading && selectedWeek?.failed === true;
  const hasOutstandingError =
    !isOutstandingLoading && outstanding?.failed === true;
  const today = moment();
  const currentWeekDate = today.clone().startOf("isoWeek").format("YYYY-MM-DD");
  const isCurrentWeek = weekDate === currentWeekDate;
  const isPastWeek = weekDate < currentWeekDate;
  const canExport = result !== null && !isLoading && !hasError && !isPastWeek;
  const days = Array.from({ length: 7 }, (_, index) =>
    weekStart.clone().add(index, "days"),
  );
  const itemsByDate: Record<string, ChoreCalendarItem[]> = {};

  useEffect(() => {
    let active = true;
    const finish = (result: FetchResultWithData<ChoreWeek>) => {
      if (!active) return;
      setLoadedWeek((previous) => ({
        start: weekDate,
        attempt: loadAttempt,
        data:
          result === "ERROR"
            ? previous?.start === weekDate
              ? previous.data
              : null
            : result,
        failed: result === "ERROR",
      }));
    };
    getChoreWeek(weekDate).then(finish, () => finish("ERROR"));
    const finishOutstanding = (
      result: FetchResultWithData<ChoreCalendarItem[]>,
    ) => {
      if (!active) return;
      setOutstanding((previous) => ({
        attempt: loadAttempt,
        data: result === "ERROR" ? (previous?.data ?? null) : result,
        failed: result === "ERROR",
      }));
    };
    getOverdueChores().then(finishOutstanding, () =>
      finishOutstanding("ERROR"),
    );
    return () => {
      active = false;
    };
  }, [weekDate, loadAttempt]);

  useEffect(() => {
    let active = true;
    const finish = (result: FetchResultWithData<ChoreVacation[]>) => {
      if (active) setVacationWeek({ start: weekDate, result });
    };
    getChoreVacationsForWeek(weekDate, weekEndDate).then(finish, () =>
      finish("ERROR"),
    );
    return () => {
      active = false;
    };
  }, [weekDate, weekEndDate, vacationAttempt]);

  useEffect(() => {
    let active = true;
    const finish = (result: FetchResultWithData<ChoreCategory[]>) => {
      if (active) setCategories(result);
    };
    getChoreCategories().then(finish, () => finish("ERROR"));
    return () => {
      active = false;
    };
  }, [categoryAttempt]);

  if (result !== null) {
    for (const item of result.items) {
      (itemsByDate[item.display_date] ??= []).push(item);
    }
    for (const [date, items] of Object.entries(itemsByDate)) {
      itemsByDate[date] = [
        ...items.filter((item) => item.status === "PENDING"),
        ...items.filter((item) => item.status !== "PENDING"),
      ];
    }
  }

  const visibleOccurrenceIds = new Set(
    days.flatMap((day) =>
      (itemsByDate[day.format("YYYY-MM-DD")] ?? []).map((item) => item.id),
    ),
  );
  const outstandingItems = outstanding?.data?.filter(
    (item) => !visibleOccurrenceIds.has(item.id),
  );

  const refreshWeek = () => {
    setLoadAttempt((attempt) => attempt + 1);
  };

  const refreshVacations = () => {
    setVacationWeek(null);
    setVacationAttempt((attempt) => attempt + 1);
  };

  const reorderDay = async (
    date: string,
    sourceId: string,
    targetId: string,
  ) => {
    if (isLoading || hasError || !selectedWeek || !result) return;
    const pending = (itemsByDate[date] ?? []).filter(
      (item) => item.status === "PENDING",
    );
    const from = pending.findIndex((item) => item.id === sourceId);
    const to = pending.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0 || from === to) return;
    const [moved] = pending.splice(from, 1);
    pending.splice(to, 0, moved);
    const ordered = pending.map((item, sort_order) => ({
      ...item,
      sort_order,
    }));
    let index = 0;
    const optimisticWeek = {
      ...selectedWeek,
      data: {
        ...result,
        items: result.items.map((item) =>
          item.display_date === date && item.status === "PENDING"
            ? ordered[index++]
            : item,
        ),
      },
    };
    setLoadedWeek(optimisticWeek);
    setIsUpdatingCalendar(true);
    try {
      const response = await reorderChores(
        pending.map((item) => item.id),
      ).catch(() => "ERROR" as const);
      if (response === "ERROR") {
        setLoadedWeek((current) =>
          current === optimisticWeek ? selectedWeek : current,
        );
        toaster.create({
          title: "Couldn't save chore order. Please try again.",
          type: "error",
        });
        return;
      }
      refreshWeek();
    } finally {
      setIsUpdatingCalendar(false);
    }
  };

  const moveToDay = async (occurrenceId: string, date: string) => {
    if (isLoading || hasError || !result) return;
    const calendarItem = result.items.find((item) => item.id === occurrenceId);
    const item =
      calendarItem ??
      outstanding?.data?.find((item) => item.id === occurrenceId);
    if (
      !calendarItem &&
      (!isCurrentWeek ||
        hasOutstandingError ||
        item?.recurrence_type === "FIXED")
    )
      return;
    if (
      !item ||
      item.status !== "PENDING" ||
      item.display_date === date ||
      !days.some((day) => day.format("YYYY-MM-DD") === date)
    )
      return;
    if (
      item.recurrence_type === "FIXED" &&
      !moment(date, "YYYY-MM-DD").isSame(
        moment(item.due_date, "YYYY-MM-DD"),
        "isoWeek",
      )
    ) {
      toaster.create({
        title: "Fixed chores must stay within their original week.",
        type: "error",
      });
      return;
    }
    setIsUpdatingCalendar(true);
    try {
      const response = await rescheduleChore(item.id, date).catch(
        () => "ERROR" as const,
      );
      if (response === "ERROR") {
        toaster.create({
          title: "Couldn't move chore. Please try again.",
          type: "error",
        });
        return;
      }
      refreshWeek();
    } finally {
      setIsUpdatingCalendar(false);
    }
  };

  const onDragOver = ({ operation: { source, target } }: DragOverEvent) => {
    const date = target?.data.date;
    if (!isSortable(source) || typeof date !== "string" || !source.element) {
      setDropPreview(null);
      return;
    }

    const height = source.element.getBoundingClientRect().height;
    if (source.initialGroup !== date) {
      setDropPreview({ kind: "append", date, height });
    } else if (isSortable(target) && source.initialIndex !== target.index) {
      setDropPreview({
        kind: "reorder",
        date,
        height,
        from: source.initialIndex,
        to: target.index,
      });
    } else {
      setDropPreview(null);
    }
  };

  const onDragEnd = (event: DragEndEvent) => {
    setDropPreview(null);
    if (event.canceled) return;
    const { source, target } = event.operation;
    if (!isSortable(source) || !target || typeof source.id !== "string") return;
    const date = target.data.date;
    if (typeof date !== "string") return;
    if (source.initialGroup !== date) return moveToDay(source.id, date);
    if (isSortable(target) && typeof target.id === "string") {
      return reorderDay(date, source.id, target.id);
    }
  };

  const exportChores = async (date?: string) => {
    if (!canExport) return;
    setExportingScope(date ?? "week");
    try {
      const response = await (
        date
          ? exportChoreDayToTodos(date)
          : exportChoreWeekToTodos(result.week_start, result.week_end)
      ).catch(() => "ERROR" as const);
      if (response === "ERROR") {
        toaster.create({
          title: "Couldn't export chores to Todo. Please try again.",
          type: "error",
        });
      } else if (response.eligible === 0) {
        toaster.create({
          title: "No eligible chores to export.",
          type: "info",
        });
      } else {
        toaster.create({
          title:
            response.created > 0
              ? "Chores exported to Todo."
              : "These chores are already in Todo.",
          description: `${response.created} added, ${response.skipped} already linked.`,
          type: response.created > 0 ? "success" : "info",
        });
      }
    } finally {
      setExportingScope(null);
    }
  };

  return (
    <VStack align="stretch" gap="2" minW="0" flex="1">
      <HStack gap="3" wrap="wrap" alignItems="center">
        {tabs}
        <Box
          position="relative"
          paddingRight="10"
          flex="1"
          minW="min(calc(100% - 7.25rem), 22rem)"
        >
          <WeekNavigation
            weekStart={weekStart}
            onWeekChange={(week) => {
              if (week.format("YYYY-MM-DD") !== weekDate) {
                setWeekStart(week);
                setLoadAttempt((attempt) => attempt + 1);
              }
            }}
          />
          <Box
            position="absolute"
            top="0"
            right="0"
            boxSize="9"
            display="flex"
            alignItems="center"
            justifyContent="center"
          >
            {isLoading && (
              <Spinner size="sm" role="status" aria-label="Loading chores" />
            )}
          </Box>
        </Box>
        <HStack gap="1" flexShrink="0">
          <IconButton
            type="button"
            variant="ghost"
            size="xs"
            boxSize="8"
            minW="8"
            padding="0"
            aria-label="Export week to Todo"
            title={
              isPastWeek
                ? "Past weeks can't be exported to Todo"
                : "Export week to Todo"
            }
            disabled={!canExport}
            loading={exportingScope === "week"}
            onClick={() => exportChores()}
          >
            <LuListTodo aria-hidden="true" />
          </IconButton>
          <ChoreVacationDialog
            onSaved={() => {
              refreshWeek();
              refreshVacations();
            }}
          />
          <IconButton
            type="button"
            variant="ghost"
            size="xs"
            boxSize="8"
            minW="8"
            padding="0"
            flexShrink="0"
            aria-label={
              isOutstandingOpen
                ? "Collapse outstanding chores"
                : "Expand outstanding chores"
            }
            aria-expanded={isOutstandingOpen}
            aria-controls="outstanding-chores-panel"
            title={
              isOutstandingOpen
                ? "Collapse outstanding chores"
                : "Expand outstanding chores"
            }
            onClick={() => setIsOutstandingOpen((open) => !open)}
          >
            {isOutstandingOpen ? (
              <LuPanelRightClose aria-hidden="true" />
            ) : (
              <LuPanelRightOpen aria-hidden="true" />
            )}
          </IconButton>
        </HStack>
      </HStack>
      {hasError && (
        <Message type="error" onRetry={refreshWeek}>
          {result === null
            ? "Couldn't load chores for this week. Please try again."
            : "Couldn't refresh chores. Displayed chores may be out of date. Please try again."}
        </Message>
      )}
      {categories === "ERROR" && (
        <Message
          type="error"
          onRetry={() => {
            setCategories(null);
            setCategoryAttempt((attempt) => attempt + 1);
          }}
        >
          Couldn't load chore category colors. Please try again.
        </Message>
      )}
      {vacations === "ERROR" && (
        <Message type="error" onRetry={refreshVacations}>
          Couldn't load vacation days. Please try again.
        </Message>
      )}
      {result !== null && result.items.length === 0 && (
        <Text role="status" fontSize="xs" color="fg.muted">
          No chores this week.
        </Text>
      )}
      <DragDropProvider onDragOver={onDragOver} onDragEnd={onDragEnd}>
        <Grid
          templateColumns={{
            base: "minmax(0, 1fr)",
            xl: isOutstandingOpen ? "minmax(0, 1fr) 14rem" : "minmax(0, 1fr)",
          }}
          templateRows={
            isOutstandingOpen
              ? { base: "minmax(320px, 1fr) auto", xl: "1fr" }
              : "1fr"
          }
          gap="3"
          alignItems="stretch"
          flex="1"
        >
          <Box
            role="region"
            aria-label="Weekly chores calendar"
            aria-busy={isWeekLoading || isUpdatingCalendar}
            minW="0"
            display="flex"
            flexDirection="column"
            overflowX="auto"
            tabIndex={0}
            borderRadius="lg"
            _focusVisible={{
              outline: "2px solid",
              outlineColor: "colorPalette.focusRing",
              outlineOffset: "4px",
            }}
          >
            <Grid
              as="ol"
              templateColumns="repeat(7, minmax(140px, 1fr))"
              flex="1"
              gap="0"
              listStyleType="none"
              margin="0"
              padding="0"
              paddingBottom="2"
            >
              {days.map((day, dayIndex) => {
                const date = day.format("YYYY-MM-DD");
                const isToday = day.isSame(today, "day");
                const isVacation =
                  vacations !== null &&
                  vacations !== "ERROR" &&
                  vacations.some(
                    ({ start_date, end_date }) =>
                      start_date <= date && date <= end_date,
                  );
                const note = result?.notes.find((note) => note.date === date);
                const dayItems = itemsByDate[date] ?? [];
                const pending = dayItems.filter(
                  (item) => item.status === "PENDING",
                );
                const preview = dropPreview?.date === date ? dropPreview : null;
                const cards = dayItems.map((item, index) => {
                  const sortableIndex =
                    item.status === "PENDING" ? index : undefined;
                  let dragOffset: string | undefined;
                  if (
                    preview?.kind === "reorder" &&
                    sortableIndex !== undefined
                  ) {
                    const { from, to, height } = preview;
                    if (
                      index >= Math.min(from, to) &&
                      index <= Math.max(from, to) &&
                      index !== from
                    ) {
                      const distance = `(${height}px + var(--chakra-spacing-1))`;
                      dragOffset = `calc(${from < to ? `-1 * ${distance}` : distance})`;
                    }
                  }
                  return (
                    <ChoreCalendarCard
                      key={item.id}
                      item={item}
                      categoryColor={
                        item.category
                          ? categoryColors.get(item.category.id)
                          : undefined
                      }
                      onCompleted={refreshWeek}
                      disabled={isLoading || hasError}
                      sortableIndex={sortableIndex}
                      dragOffset={dragOffset}
                      onReorder={(direction) => {
                        const target = pending[index + direction];
                        if (target) void reorderDay(date, item.id, target.id);
                      }}
                      onMoveDay={(direction) => {
                        const target = days[dayIndex + direction];
                        if (target)
                          void moveToDay(item.id, target.format("YYYY-MM-DD"));
                      }}
                    />
                  );
                });
                if (preview?.kind === "append") {
                  cards.splice(
                    pending.length,
                    0,
                    <Box
                      as="li"
                      key="drop-preview"
                      aria-hidden="true"
                      height={`${preview.height}px`}
                    />,
                  );
                }
                return (
                  <ChoreCalendarDay
                    as="li"
                    key={date}
                    date={date}
                    disabled={isLoading || hasError}
                    data-date={date}
                    className="group"
                    minH="320px"
                    borderLeftWidth={dayIndex === 0 ? "0" : "1px"}
                    borderColor="border"
                    backgroundColor={isVacation ? "teal.subtle/50" : undefined}
                  >
                    <VStack
                      align="stretch"
                      gap="1"
                      padding="2"
                      position="relative"
                    >
                      <HStack gap="1" wrap="wrap" justify="center">
                        <Heading
                          as="h2"
                          size="xs"
                          display="inline-flex"
                          alignItems="center"
                          gap="1"
                          fontStyle={isVacation ? "italic" : undefined}
                        >
                          {isVacation && (
                            <Box
                              asChild
                              boxSize="3"
                              flexShrink="0"
                              color="teal.fg"
                            >
                              <LuTreePalm aria-hidden="true" />
                            </Box>
                          )}
                          {isToday ? (
                            <Badge borderRadius="full">
                              {day.format("dddd")}
                            </Badge>
                          ) : (
                            day.format("dddd")
                          )}
                          {isVacation && (
                            <VisuallyHidden>, vacation</VisuallyHidden>
                          )}
                        </Heading>
                      </HStack>
                      <Text
                        asChild
                        fontSize="xs"
                        color="fg.muted"
                        textAlign="center"
                      >
                        <time
                          dateTime={date}
                          aria-current={isToday ? "date" : undefined}
                        >
                          {day.format("D MMM")}
                        </time>
                      </Text>
                      <Box
                        position="absolute"
                        bottom="0.5"
                        right="50%"
                        transform="translateX(50%)"
                        opacity="0"
                        _groupHover={{ opacity: 1 }}
                        _focusVisible={{ opacity: 1 }}
                        backgroundColor="colorPalette.muted"
                        padding="0"
                        display="flex"
                        borderRadius="full"
                      >
                        <AddNoteDialog
                          date={date}
                          savedNote={note?.note}
                          onSaved={refreshWeek}
                        />
                        <AddChoreDialog
                          onAdded={refreshWeek}
                          quickOneOffAdd={date}
                        />
                        <IconButton
                          type="button"
                          variant="ghost"
                          size="xs"
                          aria-label={`Export ${day.format("dddd, D MMM YYYY")} to Todo`}
                          title={
                            isPastWeek
                              ? "Past weeks can't be exported to Todo"
                              : "Export day to Todo"
                          }
                          disabled={!canExport}
                          loading={exportingScope === date}
                          onClick={() => exportChores(date)}
                          rounded="full"
                          boxSize="6"
                          minW="6"
                          padding="0"
                          _icon={{ boxSize: "3" }}
                        >
                          <LuListTodo aria-hidden="true" />
                        </IconButton>
                      </Box>
                    </VStack>
                    {note && (
                      <Box
                        as="p"
                        marginInline="1"
                        marginTop="1"
                        paddingInline="2"
                        paddingBlock="1"
                        borderRadius="md"
                        backgroundColor="colorPalette.muted"
                        fontSize="12px"
                        whiteSpace="pre-wrap"
                        overflowWrap="anywhere"
                        fontWeight="semibold"
                      >
                        {note.note}
                      </Box>
                    )}
                    <VStack
                      as="ol"
                      aria-label={`Chores for ${day.format("dddd, D MMM YYYY")}`}
                      align="stretch"
                      gap="1"
                      listStyleType="none"
                      margin="0"
                      padding="1"
                    >
                      {cards}
                    </VStack>
                  </ChoreCalendarDay>
                );
              })}
            </Grid>
          </Box>
          <Box
            as="aside"
            id="outstanding-chores-panel"
            hidden={!isOutstandingOpen}
            aria-labelledby="outstanding-chores-heading"
            display={isOutstandingOpen ? "flex" : "none"}
            flexDirection="column"
            minW="0"
            minH="0"
            borderLeftWidth={{ base: "0", xl: "1px" }}
            borderTopWidth={{ base: "1px", xl: "0" }}
            paddingLeft={{ base: "0", xl: "3" }}
            paddingTop={{ base: "3", xl: "0" }}
          >
            {isOutstandingOpen && (
              <>
                <Heading
                  id="outstanding-chores-heading"
                  as="h2"
                  size="sm"
                  marginBottom="1"
                >
                  Outstanding chores
                </Heading>
                {!isCurrentWeek && (
                  <Text fontSize="sm" color="fg.muted" marginBottom="3">
                    Switch to This week to move outstanding chores into the
                    calendar.
                  </Text>
                )}
                {hasOutstandingError && (
                  <Message type="error" onRetry={refreshWeek}>
                    {outstanding?.data === null
                      ? "Couldn't load outstanding chores. Please try again."
                      : "Couldn't refresh outstanding chores. Displayed chores may be out of date. Please try again."}
                  </Message>
                )}
                {outstandingItems?.length === 0 && (
                  <Text role="status" color="fg.muted" fontSize="sm">
                    No outstanding chores.
                  </Text>
                )}
                <VStack
                  as="ol"
                  aria-label="Outstanding chores"
                  aria-busy={isOutstandingLoading}
                  tabIndex={outstandingItems?.length ? 0 : undefined}
                  flex={{ xl: "1" }}
                  minH="0"
                  maxH={{ base: "60dvh", xl: "none" }}
                  contain={{ xl: "size" }}
                  overflowY="auto"
                  _focusVisible={{
                    outline: "2px solid",
                    outlineColor: "colorPalette.focusRing",
                    outlineOffset: "2px",
                  }}
                  align="stretch"
                  gap="2"
                  listStyleType="none"
                  margin="0"
                  padding="0"
                >
                  {(outstandingItems ?? []).map((item, index) => (
                    <ChoreCalendarCard
                      key={item.id}
                      item={item}
                      categoryColor={
                        item.category
                          ? categoryColors.get(item.category.id)
                          : undefined
                      }
                      onCompleted={refreshWeek}
                      disabled={isLoading || hasOutstandingError}
                      sortableIndex={
                        isCurrentWeek &&
                        !hasError &&
                        !hasOutstandingError &&
                        item.status === "PENDING" &&
                        item.recurrence_type !== "FIXED"
                          ? index
                          : undefined
                      }
                      onMoveToToday={() => {
                        void moveToDay(item.id, today.format("YYYY-MM-DD"));
                      }}
                      showDates
                    />
                  ))}
                </VStack>
              </>
            )}
          </Box>
        </Grid>
      </DragDropProvider>
    </VStack>
  );
};
