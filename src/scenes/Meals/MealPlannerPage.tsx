import {
  Box,
  Button,
  Heading,
  HStack,
  IconButton,
  Popover,
  Portal,
  Separator,
  Skeleton,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";
import { toaster } from "@/components/ui/toaster-store";
import moment from "moment";
import { useEffect, useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { WeekNavigation } from "@/components/WeekNavigation";
import { AddMealDialog } from "./AddMealDialog";
import { ShoppingListPanel } from "./ShoppingListPanel";
import { deleteMealPlanEntry, getMealPlan } from "./server";
import type { MealPlanEntryWithRecipe } from "./types";

const mealTypeLabels = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
  SNACK: "Snack",
};

export const MealPlannerPage = () => {
  const [weekStart, setWeekStart] = useState(() => moment().startOf("isoWeek"));
  const [plan, setPlan] = useState<{
    start: string;
    attempt: number;
    entries: MealPlanEntryWithRecipe[] | "ERROR";
  } | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const startDate = weekStart.format("YYYY-MM-DD");
  const endDate = weekStart.clone().add(6, "days").format("YYYY-MM-DD");
  const entries =
    plan?.start === startDate && plan.attempt === loadAttempt
      ? plan.entries
      : null;
  const refreshMeals = () => setLoadAttempt((attempt) => attempt + 1);

  const onDeleteMeal = async (id: string) => {
    setDeletingId(id);
    try {
      const result = await deleteMealPlanEntry(id).catch(
        () => "ERROR" as const,
      );
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't delete meal. Please try again later.",
          type: "error",
        });
        return;
      }
    } finally {
      setDeletingId(null);
    }
    setConfirmingId(null);
    setPlan((current) =>
      current && Array.isArray(current.entries)
        ? {
            ...current,
            entries: current.entries.filter((entry) => entry.id !== id),
          }
        : current,
    );
    toaster.create({ title: "Meal deleted successfully.", type: "success" });
    refreshMeals();
  };

  useEffect(() => {
    let active = true;
    getMealPlan(startDate, endDate).then(
      (entries) => {
        if (active)
          setPlan({ start: startDate, attempt: loadAttempt, entries });
      },
      () => {
        if (active)
          setPlan({ start: startDate, attempt: loadAttempt, entries: "ERROR" });
      },
    );
    return () => {
      active = false;
    };
  }, [startDate, endDate, loadAttempt]);
  const today = moment();
  const days = Array.from({ length: 7 }, (_, index) =>
    weekStart.clone().add(index, "days"),
  );

  return (
    <VStack align="stretch" gap="5">
      <WeekNavigation weekStart={weekStart} onWeekChange={setWeekStart} />
      <Box
        display="grid"
        gridTemplateColumns={{
          base: "minmax(0, 1fr)",
          xl: "minmax(0, 2fr) minmax(300px, 1fr)",
        }}
        gap="6"
        alignItems="start"
      >
        <VStack align="stretch" gap="3" minW="0">
          {entries === "ERROR" && (
            <HStack>
              <Text role="alert" color="fg.error">
                Couldn't load meals. Please try again.
              </Text>
              <Button variant="outline" size="sm" onClick={refreshMeals}>
                Retry
              </Button>
            </HStack>
          )}
          {entries === null && (
            <HStack role="status" fontSize="sm" color="fg.muted">
              <Spinner size="sm" aria-hidden="true" />
              <Text>Loading meals...</Text>
            </HStack>
          )}
          {entries !== "ERROR" && (
            <VStack
              as="ol"
              align="stretch"
              gap="3"
              listStyleType="none"
              margin="0"
              padding="0"
              aria-busy={entries === null}
            >
              {days.map((day) => {
                const isToday = day.isSame(today, "day");
                const date = day.format("YYYY-MM-DD");
                const meals = Array.isArray(entries)
                  ? entries.filter((entry) => entry.meal_date === date)
                  : [];
                return (
                  <Box
                    as="li"
                    key={day.format("YYYY-MM-DD")}
                    display="flex"
                    flexDirection={{ base: "column", md: "row" }}
                    alignItems={{ base: "start", md: "center" }}
                    gap="2"
                    paddingInline="4"
                    paddingBlock="2"
                    borderWidth="1px"
                    borderColor={
                      isToday ? "colorPalette.border" : "border.muted"
                    }
                    borderRadius="lg"
                    backgroundColor="bg.panel"
                  >
                    <VStack align="start" gap="1" minW={{ md: "180px" }}>
                      <Text asChild fontSize="xs" color="fg.muted">
                        <time dateTime={day.format("YYYY-MM-DD")}>
                          {day.format("D MMM YYYY")}
                        </time>
                      </Text>
                      <HStack gap="2">
                        <Heading as="h3" fontSize="md">
                          {day.format("dddd")}
                        </Heading>
                        {isToday && (
                          <Box
                            backgroundColor="colorPalette.border"
                            borderRadius="full"
                            width="2"
                            height="2"
                          />
                        )}
                      </HStack>
                    </VStack>
                    {entries === null ? (
                      <Skeleton
                        height="8"
                        flex="1"
                        width="full"
                        aria-hidden="true"
                      />
                    ) : (
                      <Box
                        display="flex"
                        flexDirection={{ base: "column", md: "row" }}
                        alignItems={{ base: "stretch", md: "center" }}
                        gap="2"
                        flex="1"
                        minW="0"
                        width="full"
                      >
                        {meals.length > 0 ? (
                          <VStack
                            align="stretch"
                            gap="2"
                            flex="1"
                            minW="0"
                            separator={<Separator />}
                          >
                            {meals.map((meal) => (
                              <HStack
                                key={meal.id}
                                justifyContent="space-between"
                                gap="3"
                                width="full"
                              >
                                <Box minW="0">
                                  <Text
                                    fontWeight="medium"
                                    overflowWrap="anywhere"
                                  >
                                    {meal.recipes?.title ??
                                      meal.title ??
                                      "Recipe unavailable"}
                                  </Text>
                                  <Text fontSize="sm" color="fg.muted">
                                    {mealTypeLabels[meal.meal_type]} ·{" "}
                                    {meal.servings}{" "}
                                    {meal.servings === 1
                                      ? "serving"
                                      : "servings"}
                                  </Text>
                                </Box>
                                <HStack gap="0" flexShrink="0">
                                  <AddMealDialog
                                    date={date}
                                    meal={meal}
                                    onAdded={refreshMeals}
                                    disabled={deletingId !== null}
                                  />
                                  <Popover.Root
                                    open={confirmingId === meal.id}
                                    onOpenChange={({ open }) => {
                                      if (deletingId) return;
                                      setConfirmingId((current) =>
                                        open
                                          ? meal.id
                                          : current === meal.id
                                            ? null
                                            : current,
                                      );
                                    }}
                                    positioning={{ placement: "bottom-end" }}
                                    closeOnEscape={!deletingId}
                                    closeOnInteractOutside={!deletingId}
                                    lazyMount
                                    unmountOnExit
                                  >
                                    <Popover.Trigger asChild>
                                      <IconButton
                                        type="button"
                                        aria-label={`Delete meal for ${day.format("dddd D MMM YYYY")}`}
                                        title="Delete meal"
                                        variant="ghost"
                                        colorPalette="red"
                                        size="sm"
                                        flexShrink="0"
                                        disabled={deletingId !== null}
                                      >
                                        <LuTrash2 aria-hidden="true" />
                                      </IconButton>
                                    </Popover.Trigger>
                                    <Portal>
                                      <Popover.Positioner>
                                        <Popover.Content>
                                          <Popover.Arrow />
                                          <Popover.Body>
                                            <Popover.Title fontWeight="bold">
                                              Delete meal
                                            </Popover.Title>
                                            <Popover.Description marginTop="3">
                                              Remove "
                                              {meal.recipes?.title ??
                                                meal.title ??
                                                "this meal"}
                                              " from {day.format("dddd D MMM")}?
                                              The recipe will not be deleted.
                                            </Popover.Description>
                                            <HStack
                                              justifyContent="end"
                                              marginTop="4"
                                            >
                                              <Popover.CloseTrigger asChild>
                                                <Button
                                                  type="button"
                                                  variant="outline"
                                                  size="sm"
                                                  disabled={deletingId !== null}
                                                >
                                                  Cancel
                                                </Button>
                                              </Popover.CloseTrigger>
                                              <Button
                                                type="button"
                                                colorPalette="red"
                                                size="sm"
                                                loading={deletingId === meal.id}
                                                disabled={deletingId !== null}
                                                onClick={() =>
                                                  onDeleteMeal(meal.id)
                                                }
                                              >
                                                Delete
                                              </Button>
                                            </HStack>
                                          </Popover.Body>
                                        </Popover.Content>
                                      </Popover.Positioner>
                                    </Portal>
                                  </Popover.Root>
                                </HStack>
                              </HStack>
                            ))}
                          </VStack>
                        ) : (
                          <Text flex="1" fontSize="sm" color="fg.muted">
                            No meals planned.
                          </Text>
                        )}
                        <Box
                          alignSelf={{ base: "end", md: "center" }}
                          flexShrink="0"
                        >
                          <AddMealDialog date={date} onAdded={refreshMeals} />
                        </Box>
                      </Box>
                    )}
                  </Box>
                );
              })}
            </VStack>
          )}
        </VStack>
        <ShoppingListPanel
          key={startDate}
          weekStart={startDate}
          refreshKey={loadAttempt}
        />
      </Box>
    </VStack>
  );
};
