import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import { Box, Field, Heading, HStack, NativeSelect, SimpleGrid, Spinner, Table, Text, VStack } from "@chakra-ui/react";
import moment from "moment";
import { useEffect, useState } from "react";
import { getChoreHistory, getChoreStatistics, getChoreStatisticsOptions, getChoreWeeklyStatistics } from "./server";
import type { Chore, ChoreHistory, ChoreStatistics, ChoreWeeklyStatistics } from "./types";

const periods = [4, 12, 26, 52, 104];
const percentage = (completed: number, total: number) => total > 0 ? Math.round(completed / total * 100) : null;
const formatPercentage = (value: number | null) => value === null ? "—" : `${value}%`;
const formatDate = (date: string | null) => date ? moment(date, "YYYY-MM-DD").format("D MMM YYYY") : "—";

type Statistics =
  | { kind: "weekly"; weeks: ChoreWeeklyStatistics[] }
  | { kind: "individual"; summary: ChoreStatistics };

function summarizeHistory({ chore, history, pending_occurrence }: ChoreHistory, start: string, end: string): ChoreStatistics {
  const completionDates: string[] = [];
  let completedMinutes = 0;
  let skipped = 0;
  let vacation = 0;
  let expired = 0;

  for (const entry of history) {
    const date = entry.status === "COMPLETED" ? entry.completed_date ?? entry.display_date : entry.display_date;
    if (date < start || date > end) continue;

    if (entry.status === "COMPLETED") {
      completionDates.push(date);
      completedMinutes += entry.duration_minutes;
    } else if (entry.status === "SKIPPED") {
      skipped++;
    } else if (entry.is_vacation) {
      vacation++;
    } else if (entry.is_expired) {
      expired++;
    }
  }

  completionDates.sort();
  const first = completionDates[0] ?? null;
  const latest = completionDates.at(-1) ?? null;
  const completed = completionDates.length;
  return {
    chore_id: chore.id,
    completed_count: completed,
    skipped_count: skipped,
    expired_count: expired,
    vacation_count: vacation,
    first_completed_date: first,
    last_completed_date: latest,
    average_interval_days: first && latest && completed > 1
      ? moment(latest, "YYYY-MM-DD").diff(moment(first, "YYYY-MM-DD"), "days") / (completed - 1)
      : null,
    completed_minutes: completedMinutes,
    completion_percentage: percentage(completed, completed + expired),
    next_due_date: pending_occurrence?.due_date ?? null,
    next_planned_date: pending_occurrence?.planned_date ?? null,
  };
}

function StatisticsSummary({ values }: { values: [string, string | number][] }) {
  return (
    <SimpleGrid as="dl" columns={{ base: 2, md: 4 }} gap="3" margin="0">
      {values.map(([label, value]) => (
        <Box key={label} borderWidth="1px" borderRadius="md" padding="3">
          <Text as="dt" fontSize="sm" color="fg.muted">{label}</Text>
          <Text as="dd" margin="0" fontWeight="semibold">{value}</Text>
        </Box>
      ))}
    </SimpleGrid>
  );
}

function WeeklyStatistics({ weeks }: { weeks: ChoreWeeklyStatistics[] }) {
  const totals = weeks.reduce((totals, week) => ({
    completed: totals.completed + week.completed,
    remaining: totals.remaining + week.remaining,
    expired: totals.expired + week.expired,
    skipped: totals.skipped + week.skipped,
    vacation: totals.vacation + week.vacation,
    completedMinutes: totals.completedMinutes + week.completed_minutes,
    remainingMinutes: totals.remainingMinutes + week.remaining_minutes,
  }), { completed: 0, remaining: 0, expired: 0, skipped: 0, vacation: 0, completedMinutes: 0, remainingMinutes: 0 });

  return (
    <>
      <StatisticsSummary values={[
        ["Completed", totals.completed],
        ["Completion rate", formatPercentage(percentage(totals.completed, totals.completed + totals.remaining + totals.expired))],
        ["Estimated completed workload", `${totals.completedMinutes} min`],
        ["Estimated remaining workload", `${totals.remainingMinutes} min`],
        ["Remaining", totals.remaining],
        ["Expired", totals.expired],
        ["Skipped", totals.skipped],
        ["Vacation", totals.vacation],
      ]} />
      <Table.ScrollArea>
        <Table.Root size="sm" aria-label="Weekly chore statistics">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>Week starting</Table.ColumnHeader>
              <Table.ColumnHeader textAlign="end">Completed</Table.ColumnHeader>
              <Table.ColumnHeader textAlign="end">Remaining</Table.ColumnHeader>
              <Table.ColumnHeader textAlign="end">Expired</Table.ColumnHeader>
              <Table.ColumnHeader textAlign="end">Completion rate</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {[...weeks].sort((a, b) => b.week_start.localeCompare(a.week_start)).map((week) => (
              <Table.Row key={week.week_start}>
                <Table.Cell whiteSpace="nowrap">{formatDate(week.week_start)}</Table.Cell>
                <Table.Cell textAlign="end">{week.completed}</Table.Cell>
                <Table.Cell textAlign="end">{week.remaining}</Table.Cell>
                <Table.Cell textAlign="end">{week.expired}</Table.Cell>
                <Table.Cell textAlign="end">{formatPercentage(week.completion_percentage)}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Table.ScrollArea>
    </>
  );
}

export const ChoreStatisticsPage = () => {
  const [choreId, setChoreId] = useState("");
  const [period, setPeriod] = useState("12");
  const [options, setOptions] = useState<FetchResultWithData<Pick<Chore, "id" | "name">[]> | null>(null);
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [statistics, setStatistics] = useState<FetchResultWithData<Statistics> | null>(null);
  const [statisticsAttempt, setStatisticsAttempt] = useState(0);
  const weekCount = period === "all" ? 0 : Number(period);
  const currentWeek = moment().startOf("isoWeek");
  const rangeStart = currentWeek.clone().subtract(Math.max(0, weekCount - 1), "weeks").format("YYYY-MM-DD");
  const rangeEnd = currentWeek.clone().add(6, "days").format("YYYY-MM-DD");

  useEffect(() => {
    let active = true;
    const finish = (result: FetchResultWithData<Pick<Chore, "id" | "name">[]>) => {
      if (active) setOptions(result);
    };
    getChoreStatisticsOptions().then(finish, () => finish("ERROR"));
    return () => { active = false; };
  }, [optionsAttempt]);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<FetchResultWithData<Statistics>> => {
      if (!choreId) {
        const weeks = await getChoreWeeklyStatistics(rangeStart, weekCount);
        return weeks === "ERROR" ? weeks : { kind: "weekly", weeks };
      }
      if (weekCount === 0) {
        const summary = await getChoreStatistics(choreId);
        return summary === "ERROR" ? summary : { kind: "individual", summary };
      }
      const history = await getChoreHistory(choreId);
      return history === "ERROR" ? history : { kind: "individual", summary: summarizeHistory(history, rangeStart, rangeEnd) };
    };
    const finish = (result: FetchResultWithData<Statistics>) => {
      if (active) setStatistics(result);
    };
    load().then(finish, () => finish("ERROR"));
    return () => { active = false; };
  }, [choreId, weekCount, rangeStart, rangeEnd, statisticsAttempt]);

  return (
    <VStack align="stretch" gap="4">
      <Heading as="h2" size="lg">Chore statistics</Heading>
      <HStack gap="3" align="start" wrap="wrap">
        <Field.Root width={{ base: "full", sm: "60" }}>
          <Field.Label>Chore</Field.Label>
          <NativeSelect.Root disabled={!Array.isArray(options)}>
            <NativeSelect.Field value={choreId} onChange={(event) => {
              const id = event.currentTarget.value;
              if (!id && period === "all") setPeriod("12");
              setChoreId(id);
              setStatistics(null);
            }}>
              <option value="">All chores</option>
              {Array.isArray(options) && options.map((chore) => <option key={chore.id} value={chore.id}>{chore.name}</option>)}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Field.Root>
        <Field.Root width={{ base: "full", sm: "48" }}>
          <Field.Label>Period</Field.Label>
          <NativeSelect.Root>
            <NativeSelect.Field value={period} onChange={(event) => {
              setPeriod(event.currentTarget.value);
              setStatistics(null);
            }}>
              {periods.map((weeks) => <option key={weeks} value={weeks}>Last {weeks} weeks</option>)}
              {choreId && <option value="all">All time</option>}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </Field.Root>
      </HStack>
      {options === "ERROR" && (
        <Message type="error" onRetry={() => {
          setOptions(null);
          setOptionsAttempt((attempt) => attempt + 1);
        }}>
          Couldn't load the chore list. Please try again.
        </Message>
      )}
      <Text fontSize="sm" color="fg.muted">{weekCount === 0 ? "All time" : `${formatDate(rangeStart)} to ${formatDate(rangeEnd)}`}</Text>
      {statistics === null ? (
        <Spinner size="sm" role="status" aria-label="Loading chore statistics" />
      ) : statistics === "ERROR" ? (
        <Message type="error" onRetry={() => {
          setStatistics(null);
          setStatisticsAttempt((attempt) => attempt + 1);
        }}>
          Couldn't load chore statistics. Please try again.
        </Message>
      ) : statistics.kind === "weekly" ? (
        statistics.weeks.length === 0
          ? <Text role="status" color="fg.muted">No statistics for this period.</Text>
          : <WeeklyStatistics weeks={statistics.weeks} />
      ) : (
        <StatisticsSummary values={[
          ["Completed", statistics.summary.completed_count],
          ["Completion rate", formatPercentage(statistics.summary.completion_percentage)],
          ["Estimated completed workload", `${statistics.summary.completed_minutes} min`],
          ["Average completion interval", statistics.summary.average_interval_days === null
            ? "—" : `${Number(statistics.summary.average_interval_days.toFixed(1))} days`],
          ["Skipped", statistics.summary.skipped_count],
          ["Expired", statistics.summary.expired_count],
          ["Vacation", statistics.summary.vacation_count],
          ["First completion", formatDate(statistics.summary.first_completed_date)],
          ["Latest completion", formatDate(statistics.summary.last_completed_date)],
          ...(statistics.summary.next_due_date || statistics.summary.next_planned_date ? [
            ["Next due", formatDate(statistics.summary.next_due_date)],
            ["Next planned", formatDate(statistics.summary.next_planned_date)],
          ] as [string, string][] : []),
        ]} />
      )}
    </VStack>
  );
};
