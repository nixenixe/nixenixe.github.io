import { Box, Heading, HStack, SimpleGrid, Stat, Text } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import type { TreadmillWorkout } from "./types";
import { getWorkoutProgress } from "./utils";

interface WorkoutStatsProps {
  workouts: TreadmillWorkout[];
}

function format(value: number) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export const WorkoutStats = ({ workouts }: WorkoutStatsProps) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const progress = getWorkoutProgress(workouts, now);
  const { recent, weekly, personalBests, history } = progress;
  const cards = [
    {
      label: "Average workout score",
      value:
        progress.averageScore === null
          ? "No workouts yet"
          : format(progress.averageScore),
      help: "Across all workouts",
    },
    {
      label: "Recent score trend",
      value:
        recent === null
          ? "Needs 10 workouts"
          : recent.changePercent === null
            ? `${format(recent.latest)} score`
            : `${recent.changePercent.toLocaleString(undefined, { maximumFractionDigits: 2, signDisplay: "exceptZero" })}%`,
      help:
        recent === null
          ? "Latest 5 workouts compared with the previous 5."
          : `Latest 5: ${format(recent.latest)} / previous 5: ${format(recent.previous)}${recent.changePercent === null ? " (percentage unavailable from a zero baseline)" : ""}`,
    },
    {
      label: "Average intensity",
      value:
        progress.averageIntensity === null
          ? "No training time yet"
          : `${format(progress.averageIntensity)} score/min`,
      help: "Total score divided by total training minutes",
    },
    {
      label: "Weekly training time",
      value: `${format(weekly.minutes)} min`,
      help: `Previous week: ${format(weekly.previousMinutes)} min.`,
    },
    {
      label: "Weekly consistency",
      value: `${weekly.count} workouts`,
      help: `Previous week: ${weekly.previousCount} workouts.`,
    },
  ];
  const maximum = history.reduce(
    (max, workout) => Math.max(max, workout.score),
    1,
  );
  const points = history.map((workout, index) => ({
    ...workout,
    x: history.length === 1 ? 320 : 50 + (index / (history.length - 1)) * 560,
    y: 190 - (workout.score / maximum) * 170,
    rollingY:
      workout.rollingAverage === null
        ? null
        : 190 - (workout.rollingAverage / maximum) * 170,
  }));
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <Box
      marginBottom="4"
      display="flex"
      flexDirection={{ base: "column", xl: "row" }}
      alignItems="start"
      gap="4"
    >
      <SimpleGrid
        columns={{ base: 1, md: 2, "2xl": 3 }}
        gap="3"
        flex="1"
        minW="0"
        w="full"
      >
        {cards.map((card) => (
          <Stat.Root
            key={card.label}
            borderWidth="1px"
            borderRadius="md"
            borderColor="colorPalette.400"
            padding="4"
          >
            <Stat.Label>{card.label}</Stat.Label>
            <Stat.ValueText fontSize="2xl">{card.value}</Stat.ValueText>
            <Stat.HelpText>{card.help}</Stat.HelpText>
          </Stat.Root>
        ))}
        <Stat.Root
          borderWidth="1px"
          borderRadius="md"
          borderColor="colorPalette.400"
          padding="4"
        >
          <Stat.Label>Highest workout score</Stat.Label>
          <Stat.ValueText fontSize="2xl">
            {personalBests === null
              ? "No workouts yet"
              : `${format(personalBests.score)} score`}
          </Stat.ValueText>
          {personalBests !== null && (
            <Stat.HelpText>
              Longest workout: {format(personalBests.duration)} min.{" "}
              {personalBests.intensity === null
                ? ""
                : `Highest intensity: ${format(personalBests.intensity)} score/min`}
            </Stat.HelpText>
          )}
        </Stat.Root>
      </SimpleGrid>
      <Box
        borderWidth="1px"
        borderRadius="md"
        borderColor="colorPalette.400"
        padding="4"
        maxW="640px"
        w={{ base: "full", xl: "520px", "2xl": "640px" }}
        minW="0"
        flexShrink="0"
      >
        <Heading as="h2" size="md" marginBottom="2">
          Score progress
        </Heading>
        {first === undefined || last === undefined ? (
          <Text color="fg.muted">
            Add a workout to see your progress chart.
          </Text>
        ) : (
          <>
            <HStack gap="4" wrap="wrap" fontSize="sm" marginBottom="2">
              <Text color="orange.fg">Solid: workout score</Text>
              <Text color="blue.fg">Dashed: 5-workout average</Text>
            </HStack>
            <Box overflowX="auto">
              <svg
                viewBox="0 0 640 240"
                width="100%"
                style={{ minWidth: "480px" }}
                role="img"
                aria-label="Workout score progress"
              >
                <title>Workout scores and five-workout rolling average</title>
                <desc>
                  Each point is one workout, ordered chronologically. Latest
                  score: {format(last.score)}.
                  {last.rollingAverage === null
                    ? " The rolling average needs five workouts."
                    : ` Latest rolling average: ${format(last.rollingAverage)}.`}
                </desc>
                {[0, maximum / 2, maximum].map((value) => {
                  const y = 190 - (value / maximum) * 170;
                  return (
                    <g key={value}>
                      <line x1="50" y1={y} x2="610" y2={y} stroke="var(--chakra-colors-border)" />
                      <text
                        x="44"
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fill="var(--chakra-colors-fg-muted)"
                      >
                        {format(value)}
                      </text>
                    </g>
                  );
                })}
                <polyline
                  points={points
                    .map((point) => `${point.x},${point.y}`)
                    .join(" ")}
                  fill="none"
                  stroke="var(--chakra-colors-orange-fg)"
                  strokeWidth="2"
                />
                <polyline
                  points={points
                    .filter((point) => point.rollingY !== null)
                    .map((point) => `${point.x},${point.rollingY}`)
                    .join(" ")}
                  fill="none"
                  stroke="var(--chakra-colors-blue-fg)"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                {points.map((point) => (
                  <g key={point.id}>
                    <circle cx={point.x} cy={point.y} r="3" fill="var(--chakra-colors-orange-fg)">
                      <title>{`${formatDate(point.date)}: ${format(point.score)} score`}</title>
                    </circle>
                    {point.rollingY !== null &&
                      point.rollingAverage !== null && (
                        <circle
                          cx={point.x}
                          cy={point.rollingY}
                          r="3"
                          fill="var(--chakra-colors-blue-fg)"
                        >
                          <title>{`5-workout average: ${format(point.rollingAverage)}`}</title>
                        </circle>
                      )}
                  </g>
                ))}
                <text
                  x={first.x}
                  y="218"
                  textAnchor={points.length === 1 ? "middle" : "start"}
                  fontSize="11"
                  fill="var(--chakra-colors-fg-muted)"
                >
                  {formatDate(first.date)}
                </text>
                {points.length > 1 && (
                  <text
                    x={last.x}
                    y="218"
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--chakra-colors-fg-muted)"
                  >
                    {formatDate(last.date)}
                  </text>
                )}
              </svg>
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
};
