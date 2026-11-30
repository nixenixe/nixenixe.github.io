import { Box, HStack, SimpleGrid, Stat } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { LuCalendarClock, LuTimer, LuTrendingUp } from "react-icons/lu";
import type { ProductUsage } from "./types";
import {
  getAveragePackageDurationDays,
  getAveragePackagesPerYear,
  getEstimatedNextOpeningDate,
  getNextOpeningBadgeColor,
} from "./utils";

interface ProductUsageStatsProps {
  usage: ProductUsage[];
}

export const ProductUsageStats = ({ usage }: ProductUsageStatsProps) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const packagesPerYear = getAveragePackagesPerYear(usage);
  const durationDays = getAveragePackageDurationDays(usage);
  const nextOpening = getEstimatedNextOpeningDate(usage);
  const isOpeningSoon = getNextOpeningBadgeColor(nextOpening, now) === "orange";

  return (
    <SimpleGrid columns={{ base: 1, md: 3 }} gap="3" marginTop="4">
      <Stat.Root borderWidth="1px" borderRadius="md" padding="4" borderColor="colorPalette.400">
        <Stat.Label>
          <HStack gap="2">
            <LuTrendingUp aria-hidden="true" />
            Units / year
          </HStack>
        </Stat.Label>
        <Stat.ValueText fontSize={typeof packagesPerYear === "number" ? "2xl" : "lg"}>
          {packagesPerYear === "ERROR"
            ? "Unavailable"
            : packagesPerYear === null
              ? "Not enough history"
              : packagesPerYear.toFixed(1)}
        </Stat.ValueText>
        <Stat.HelpText color={packagesPerYear === "ERROR" ? "fg.error" : "fg.muted"}>
          {packagesPerYear === "ERROR"
            ? "Couldn't calculate usage from recorded opening dates."
            : packagesPerYear === null
              ? "Needs at least two distinct opening dates."
              : "Estimated average annual usage"}
        </Stat.HelpText>
      </Stat.Root>
      <Stat.Root borderWidth="1px" borderRadius="md" padding="4" borderColor="colorPalette.400">
        <Stat.Label>
          <HStack gap="2">
            <LuTimer aria-hidden="true" />
            Unit lifespan
          </HStack>
        </Stat.Label>
        <Stat.ValueText fontSize={typeof durationDays === "number" ? "2xl" : "lg"}>
          {durationDays === "ERROR" ? (
            "Unavailable"
          ) : durationDays === null ? (
            "No completed units"
          ) : (
            <HStack gap="2" align="center">
              {durationDays.toFixed(1)}
              <Stat.ValueUnit>days</Stat.ValueUnit>
            </HStack>
          )}
        </Stat.ValueText>
        <Stat.HelpText color={durationDays === "ERROR" ? "fg.error" : "fg.muted"}>
          {durationDays === "ERROR"
            ? "Couldn't calculate lifespan from recorded dates."
            : durationDays === null
              ? "Based on completed units only."
              : `About ${(durationDays / (365 / 12)).toFixed(1)} months per unit`}
        </Stat.HelpText>
      </Stat.Root>
      <Stat.Root borderWidth="1px" borderRadius="md" padding="4" borderColor="colorPalette.400">
        <Stat.Label>
          <HStack gap="2">
            <LuCalendarClock aria-hidden="true" />
            Next opening
          </HStack>
        </Stat.Label>
        <Stat.ValueText fontSize={nextOpening === null || nextOpening === "ERROR" ? "lg" : "xl"}>
          {nextOpening === "ERROR" ? (
            "Unavailable"
          ) : nextOpening === null ? (
            "Not enough history"
          ) : (
            <HStack as="span" gap="2" align="center">
              {isOpeningSoon && (
                <Box
                  as="span"
                  role="img"
                  aria-label="Estimated opening within the next 7 days"
                  title="Estimated opening within the next 7 days"
                  boxSize="3"
                  flexShrink="0"
                  borderRadius="full"
                  bg="orange.400"
                  animation="pulse"
                  _motionReduce={{ animation: "none" }}
                />
              )}
              <time dateTime={nextOpening.toISOString()}>
                {nextOpening.toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </time>
            </HStack>
          )}
        </Stat.ValueText>
        <Stat.HelpText color={nextOpening === "ERROR" ? "fg.error" : "fg.muted"}>
          {nextOpening === "ERROR"
            ? "Couldn't estimate the next opening from recorded dates."
            : nextOpening === null
              ? "Needs at least two distinct opening dates."
              : "Estimated from your opening history"}
        </Stat.HelpText>
      </Stat.Root>
    </SimpleGrid>
  );
};
