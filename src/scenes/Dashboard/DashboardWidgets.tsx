import {
  Box,
  Collapsible,
  Heading,
  HStack,
  Icon,
  IconButton,
  SimpleGrid,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useContext, type ReactNode } from "react";
import type { IconType } from "react-icons";
import {
  LuArrowUpRight,
  LuChevronDown,
  LuDumbbell,
  LuListChecks,
  LuPackage,
  LuShoppingBasket,
  LuSprayCan,
  LuUtensils,
} from "react-icons/lu";
import { Link as ReactLink } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Message } from "@/components/Message";
import { routes } from "@/routes";
import { ChoreCalendarCard } from "../Chores/ChoreCalendarCard";
import type { ChoreCalendarItem } from "../Chores/types";
import type { ChoreDashboardSummary, Dashboard, DashboardMeal } from "./types";
import { UserContext } from "@/types";
import {
  canAccessScene,
  sceneConfig,
  type SceneDefinition,
} from "@/navigation";
import moment from "moment";

function formatNumber(value: number) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function Widget({
  title,
  icon,
  href,
  summary,
  scene,
  children,
}: {
  title: string;
  icon: IconType;
  href: string;
  summary: string;
  scene: SceneDefinition;
  children: ReactNode;
}) {
  const userContext = useContext(UserContext);
  if (!canAccessScene(scene, userContext?.user, href)) return null;

  return (
    <Collapsible.Root asChild defaultOpen={false} lazyMount>
      <Stack
        as="section"
        aria-label={title}
        gap="0"
        padding={{ base: "3", md: "4" }}
        minW="0"
        borderWidth="1px"
        borderColor="border"
        borderRadius="lg"
        backgroundColor="bg.panel"
        shadow="sm"
      >
        <HStack gap="2" minHeight="11" position="relative">
          <Collapsible.Trigger
            type="button"
            aria-label={`Toggle ${title} widget`}
            display="flex"
            alignItems="center"
            textAlign="start"
            gap="4"
            flex="1"
            minW="0"
            minHeight="11"
            cursor="pointer"
            borderRadius="sm"
            _focusVisible={{
              outline: "2px solid",
              outlineColor: "colorPalette.400",
              outlineOffset: "4px",
            }}
          >
            <Icon
              as={icon}
              boxSize="8"
              color="colorPalette.500"
              flexShrink="0"
              aria-hidden="true"
            />
            <Stack
              as="span"
              gap="0"
              flex="1"
              minW="0"
              marginInlineEnd="10"
              overflowWrap="anywhere"
            >
              <Heading
                as="span"
                role="heading"
                aria-level={2}
                fontSize="xs"
                color="fg.muted"
                fontWeight="semibold"
                textTransform="uppercase"
                letterSpacing="wide"
                lineHeight="inherit"
              >
                {title}
              </Heading>
              <Text as="span" fontSize="xl" fontWeight="semibold">
                {summary}
              </Text>
            </Stack>
            <Collapsible.Indicator
              asChild
              boxSize="5"
              flexShrink="0"
              _open={{ transform: "rotate(180deg)" }}
            >
              <LuChevronDown aria-hidden="true" />
            </Collapsible.Indicator>
          </Collapsible.Trigger>
          <IconButton
            asChild
            position="absolute"
            insetInlineEnd="7"
            variant="ghost"
            size="sm"
            borderRadius="full"
            aria-label={`Open ${title}`}
            title={`Open ${title}`}
          >
            <ReactLink to={href}>
              <LuArrowUpRight aria-hidden="true" />
            </ReactLink>
          </IconButton>
        </HStack>
        <Collapsible.Content>
          <Stack gap="2" paddingTop="3" minW="0" overflowWrap="anywhere">
            {children}
          </Stack>
        </Collapsible.Content>
      </Stack>
    </Collapsible.Root>
  );
}

function MealList({
  meals,
  emptyMessage,
}: {
  meals: DashboardMeal[];
  emptyMessage: string;
}) {
  if (meals.length === 0) {
    return (
      <Text color="fg.muted" fontSize="sm">
        {emptyMessage}
      </Text>
    );
  }

  return (
    <Stack as="ul" listStyleType="none" gap="3" margin="0" padding="0">
      {meals.map((meal) => (
        <Box as="li" key={meal.id}>
          <Text fontWeight="medium">{meal.title ?? meal.recipe_name}</Text>
          {meal.title && meal.recipe_id && (
            <Text fontSize="sm" color="fg.muted">
              {meal.recipe_name}
            </Text>
          )}
          <Text fontSize="sm" color="fg.muted">
            <time dateTime={meal.meal_date}>{formatDate(meal.meal_date)}</time>
            {" · "}Servings: {formatNumber(meal.servings)}
          </Text>
        </Box>
      ))}
    </Stack>
  );
}

function ChoreList({ items, emptyMessage, showDates, disabled, onCompleted }: {
  items: ChoreCalendarItem[];
  emptyMessage: string;
  showDates?: boolean;
  disabled: boolean;
  onCompleted: () => void;
}) {
  return items.length === 0 ? (
    <Text color="fg.muted" fontSize="sm">{emptyMessage}</Text>
  ) : (
    <Stack as="ul" listStyleType="none" gap="1" margin="0" padding="0">
      {items.map((item) => (
        <ChoreCalendarCard key={item.id} item={item} showDates={showDates} disabled={disabled} onCompleted={onCompleted} completionOnly />
      ))}
    </Stack>
  );
}

function ChoreProgress({ summary }: { summary: ChoreDashboardSummary }) {
  return (
    <Text color="fg.muted" fontSize="sm">
      {formatNumber(summary.completed)} completed{" · "}
      {formatNumber(summary.remaining)} remaining{" · "}
      {formatNumber(summary.remaining_minutes)} min left
      {summary.completion_percentage !== null && ` · ${formatNumber(summary.completion_percentage)}% complete`}
    </Text>
  );
}

export const DashboardWidgets = ({
  dashboard, onChoresChanged, choresRefreshing = false, choresRefreshFailed = false,
}: {
  dashboard: Dashboard;
  onChoresChanged: () => void;
  choresRefreshing?: boolean;
  choresRefreshFailed?: boolean;
}) => {
  const {
    todos,
    meal_plan: meals,
    shopping_list: shopping,
    products,
    workouts,
    chores,
  } = dashboard;
  const weekStart = moment(dashboard.week_start, "YYYY-MM-DD");
  const weekEnd = weekStart.clone().add(6, "days").format("YYYY-MM-DD");

  return (
    <>
    <HStack gap="4">
      <PageHeader title="Dashboard" />
      <Text color="fg.muted" marginBottom="5">
        Week {weekStart.isoWeek()}{" · "}
        <time dateTime={dashboard.week_start}>
          {formatDate(dashboard.week_start)}
        </time>
        {" - "}
        <time dateTime={weekEnd}>{formatDate(weekEnd)}</time>
      </Text>
    </HStack>
      {choresRefreshFailed && (
        <Box marginBottom="3">
          <Message type="error" onRetry={onChoresChanged}>
            Couldn't refresh the dashboard. The displayed data may be out of date.
          </Message>
        </Box>
      )}
      <SimpleGrid
        columns={{ base: 1, md: 2, xl: 3 }}
        gap="3"
        alignItems="stretch"
      >
        <Widget
          title="To-do"
          icon={LuListChecks}
          href={routes.TODO}
          scene={sceneConfig.todo}
          summary={`${formatNumber(todos.remaining)} remaining`}
        >
          <Text color="fg.muted" fontSize="sm">
            {formatNumber(todos.completed)} of {formatNumber(todos.total)}{" "}
            completed
            {" · "}
            {formatNumber(todos.remaining_minutes)} min left
          </Text>
          {todos.items.length === 0 ? (
            <Text color="fg.muted" fontSize="sm">
              {todos.total === 0
                ? "No tasks yet."
                : todos.remaining === 0
                  ? "All caught up!"
                  : "No tasks to preview."}
            </Text>
          ) : (
            <Stack as="ul" listStyleType="none" gap="2" margin="0" padding="0">
              {todos.items.map((task) => (
                <HStack
                  as="li"
                  key={task.id}
                  justify="space-between"
                  align="start"
                  gap="3"
                >
                  <Text minW="0">{task.title}</Text>
                  <Text color="fg.muted" fontSize="sm" flexShrink="0">
                    {formatNumber(task.duration_minutes)} min
                  </Text>
                </HStack>
              ))}
            </Stack>
          )}
        </Widget>

        <Widget
          title="Chores"
          icon={LuSprayCan}
          href={routes.CHORES.CALENDAR}
          scene={sceneConfig.chores}
          summary={`${formatNumber(chores.today.remaining)} remaining today`}
        >
          {choresRefreshing && <Spinner size="sm" role="status" aria-label="Refreshing chores" />}
          <Heading as="h3" size="sm">Today</Heading>
          <ChoreProgress summary={chores.today} />
          <ChoreList
            items={chores.today.items}
            emptyMessage="No chores scheduled for today."
            disabled={choresRefreshing || choresRefreshFailed}
            onCompleted={onChoresChanged}
          />
          <Heading as="h3" size="sm">This week</Heading>
          <ChoreProgress summary={chores.week} />
          <Heading as="h3" size="sm">Overdue this week</Heading>
          <Text color="fg.muted" fontSize="sm">
            {formatNumber(chores.overdue_this_week.count)} overdue{" · "}
            {formatNumber(chores.overdue_this_week.remaining_minutes)} min left
          </Text>
          <ChoreList
            items={chores.overdue_this_week.items}
            emptyMessage="No overdue chores this week."
            showDates
            disabled={choresRefreshing || choresRefreshFailed}
            onCompleted={onChoresChanged}
          />
          <Heading as="h3" size="sm">Outstanding from previous weeks</Heading>
          <Text color="fg.muted" fontSize="sm">
            {formatNumber(chores.outstanding.count)} outstanding{" · "}
            {formatNumber(chores.outstanding.remaining_minutes)} min left
          </Text>
          <ChoreList
            items={chores.outstanding.items}
            emptyMessage="No outstanding chores from previous weeks."
            showDates
            disabled={choresRefreshing || choresRefreshFailed}
            onCompleted={onChoresChanged}
          />
        </Widget>

        <Widget
          title="Meals"
          icon={LuUtensils}
          href={routes.MEALS.PLANNER}
          scene={sceneConfig.meals}
          summary={
            meals.today.length === 0
              ? "No meals planned for today."
              : meals.today
                  .map((meal) => meal.title ?? meal.recipe_name)
                  .join(", ")
          }
        >
          <Heading as="h3" size="sm">
            Today
          </Heading>
          <MealList
            meals={meals.today}
            emptyMessage="No meals planned for today."
          />
          <Heading as="h3" size="sm">
            Upcoming
          </Heading>
          <MealList
            meals={meals.upcoming}
            emptyMessage="No upcoming meals planned."
          />
        </Widget>

        <Widget
          title="Shopping list"
          icon={LuShoppingBasket}
          href={routes.MEALS.PLANNER}
          scene={sceneConfig.meals}
          summary={`${formatNumber(shopping.remaining)} to pick up`}
        >
          <Text color="fg.muted" fontSize="sm">
            {formatNumber(shopping.checked)} of {formatNumber(shopping.total)}{" "}
            checked off
          </Text>
          {shopping.items.length === 0 ? (
            <Text color="fg.muted" fontSize="sm">
              {shopping.remaining === 0
                ? "Nothing left to buy."
                : "No shopping items to preview."}
            </Text>
          ) : (
            <Stack as="ul" listStyleType="none" gap="3" margin="0" padding="0">
              {shopping.items.map((item) => (
                <Box as="li" key={item.id}>
                  <HStack justify="space-between" align="start" gap="3">
                    <Text fontWeight="medium" flex="1" minW="0">
                      {item.name}
                    </Text>
                    <Text
                      fontSize="sm"
                      color="fg.muted"
                      flexShrink="0"
                      maxW="50%"
                      textAlign="end"
                    >
                      {item.quantity === null
                        ? "Quantity not specified"
                        : `${formatNumber(item.quantity)}${item.unit ? ` ${item.unit}` : ""}`}
                    </Text>
                  </HStack>
                  <Text fontSize="sm" color="fg.muted">
                    {item.category}
                  </Text>
                </Box>
              ))}
            </Stack>
          )}
        </Widget>

        <Widget
          title="Products"
          icon={LuPackage}
          href={routes.PRODUCTS}
          scene={sceneConfig.products}
          summary={`${formatNumber(products.count)} running low`}
        >
          <Text color="fg.muted" fontSize="sm">
            Next opening within {formatNumber(products.threshold_days)} days
          </Text>
          {products.running_low.length === 0 ? (
            <Text color="fg.muted" fontSize="sm">
              No products running low.
            </Text>
          ) : (
            <Stack as="ul" listStyleType="none" gap="3" margin="0" padding="0">
              {products.running_low.map((product) => (
                <Box as="li" key={product.id}>
                  <Text fontWeight="medium">{product.name}</Text>
                  <Text fontSize="sm" color="fg.muted">
                    {product.category}
                    {" · "}Stock: {formatNumber(product.stock)}
                  </Text>
                  <Text fontSize="sm">
                    {product.days_until_next_opening < 0
                      ? `Next opening overdue by ${formatNumber(Math.abs(product.days_until_next_opening))} days`
                      : product.days_until_next_opening === 0
                        ? "Next opening due today"
                        : `Next opening in ${formatNumber(product.days_until_next_opening)} days`}
                  </Text>
                  <Text fontSize="sm" color="fg.muted">
                    {product.average_lifetime === null
                      ? "Average lifespan unavailable"
                      : `Average lifespan: ${formatNumber(product.average_lifetime)} days`}
                  </Text>
                </Box>
              ))}
            </Stack>
          )}
        </Widget>

        <Widget
          title="Workouts"
          icon={LuDumbbell}
          href={routes.WORKOUTS}
          scene={sceneConfig.workouts}
          summary={`${formatNumber(workouts.count)} workouts`}
        >
          <Text color="fg.muted" fontSize="sm">
            Week of {formatDate(dashboard.week_start)}
          </Text>
          <SimpleGrid as="dl" columns={2} gap="3">
            <Box>
              <Text as="dt" color="fg.muted" fontSize="sm">
                Training time
              </Text>
              <Text as="dd" fontWeight="medium">
                {formatNumber(workouts.total_minutes)} min
              </Text>
            </Box>
            <Box>
              <Text as="dt" color="fg.muted" fontSize="sm">
                Distance
              </Text>
              <Text as="dd" fontWeight="medium">
                {formatNumber(workouts.distance_km)} km
              </Text>
            </Box>
            <Box>
              <Text as="dt" color="fg.muted" fontSize="sm">
                Elevation
              </Text>
              <Text as="dd" fontWeight="medium">
                {formatNumber(workouts.elevation_m)} m
              </Text>
            </Box>
          </SimpleGrid>
          {workouts.count === 0 && (
            <Text color="fg.muted" fontSize="sm">
              No workouts recorded for this week.
            </Text>
          )}
        </Widget>
      </SimpleGrid>
    </>
  );
};
