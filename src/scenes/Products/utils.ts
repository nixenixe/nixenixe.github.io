import type { FetchResultWithData } from "@/types";
import type { ProductUsage } from "./types";

type OpeningStatistics = {
  latestOpenedAt: number;
  averageIntervalMilliseconds: number;
};

function getOpeningStatistics(
  usage: ProductUsage[],
): FetchResultWithData<OpeningStatistics | null> {
  const openedAt = usage.map((entry) => Date.parse(entry.opened_at));
  if (openedAt.some((timestamp) => !Number.isFinite(timestamp))) {
    return "ERROR";
  }

  if (openedAt.length < 2) {
    return null;
  }

  openedAt.sort((a, b) => a - b);
  const elapsedMilliseconds = openedAt[openedAt.length - 1] - openedAt[0];
  if (elapsedMilliseconds === 0) {
    return null;
  }

  return {
    latestOpenedAt: openedAt[openedAt.length - 1],
    averageIntervalMilliseconds: elapsedMilliseconds / (openedAt.length - 1),
  };
}

export function getAveragePackagesPerYear(
  usage: ProductUsage[],
): FetchResultWithData<number | null> {
  const statistics = getOpeningStatistics(usage);
  if (statistics === "ERROR" || statistics === null) {
    return statistics;
  }

  const millisecondsPerYear = 365 * 24 * 60 * 60 * 1000;
  return millisecondsPerYear / statistics.averageIntervalMilliseconds;
}

export function getEstimatedNextOpeningDate(
  usage: ProductUsage[],
): FetchResultWithData<Date | null> {
  const statistics = getOpeningStatistics(usage);
  if (statistics === "ERROR" || statistics === null) {
    return statistics;
  }

  const date = new Date(
    statistics.latestOpenedAt + Math.round(statistics.averageIntervalMilliseconds),
  );
  return Number.isFinite(date.getTime()) ? date : "ERROR";
}

export function getNextOpeningBadgeColor(
  nextOpening: FetchResultWithData<Date | null>,
  now: number,
): "red" | "orange" | "green" | "gray" {
  if (nextOpening === null || nextOpening === "ERROR") {
    return "gray";
  }

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const openingDay = new Date(nextOpening);
  openingDay.setHours(0, 0, 0, 0);
  if (openingDay < today) {
    return "red";
  }

  const weekFromToday = new Date(today);
  weekFromToday.setDate(today.getDate() + 7);
  return openingDay <= weekFromToday ? "orange" : "green";
}

export function getAveragePackageDurationDays(
  usage: ProductUsage[],
): FetchResultWithData<number | null> {
  let totalMilliseconds = 0;
  let completedPackages = 0;

  for (const entry of usage) {
    if (entry.finished_at === null) {
      continue;
    }

    const duration = Date.parse(entry.finished_at) - Date.parse(entry.opened_at);
    if (!Number.isFinite(duration) || duration < 0) {
      return "ERROR";
    }

    totalMilliseconds += duration;
    completedPackages++;
  }

  if (completedPackages === 0) {
    return null;
  }

  return totalMilliseconds / completedPackages / (24 * 60 * 60 * 1000);
}
