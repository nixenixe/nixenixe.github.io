import { Box, Tabs, VisuallyHidden } from "@chakra-ui/react";
import { useContext } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { routes } from "@/routes";
import { UserContext } from "@/types";
import { canAccessScene, sceneConfig } from "@/navigation";
import { ChoresRouter } from "./ChoresRouter";
import { LuCalendarDays, LuChartNoAxesColumn, LuSprayCan } from "react-icons/lu";

export const ChoresPage = () => {
  const navigate = useNavigate();
  const listMatch = useMatch(routes.CHORES.LIST);
  const statisticsMatch = useMatch(routes.CHORES.STATISTICS);
  const selectedTab = statisticsMatch ? "statistics" : listMatch ? "list" : "calendar";
  const userContext = useContext(UserContext);
  const tabs = (
    <Tabs.List flexShrink="0">
      {canAccessScene(sceneConfig.chores, userContext?.user, routes.CHORES.CALENDAR) && (
        <Tabs.Trigger value="calendar">
          <LuCalendarDays aria-hidden="true" />
          Calendar
        </Tabs.Trigger>
      )}
      {canAccessScene(sceneConfig.chores, userContext?.user, routes.CHORES.LIST) && (
        <Tabs.Trigger value="list">
          <LuSprayCan aria-hidden="true" />
          Chores list
        </Tabs.Trigger>
      )}
      {canAccessScene(sceneConfig.chores, userContext?.user, routes.CHORES.STATISTICS) && (
        <Tabs.Trigger value="statistics">
          <LuChartNoAxesColumn aria-hidden="true" />
          Statistics
        </Tabs.Trigger>
      )}
    </Tabs.List>
  );

  return (
    <Box display="flex" flexDirection="column" flex="1" minW="0">
      <VisuallyHidden as="h1">Chores</VisuallyHidden>
      <Tabs.Root
        display="flex"
        flexDirection="column"
        flex="1"
        minW="0"
        size={selectedTab === "calendar" ? "sm" : undefined}
        value={selectedTab}
        onValueChange={({ value }) => {
          if (value === "statistics") navigate(routes.CHORES.STATISTICS);
          else navigate(value === "list" ? routes.CHORES.LIST : routes.CHORES.CALENDAR);
        }}
      >
        {selectedTab !== "calendar" && <Box marginBottom="6">{tabs}</Box>}
        <ChoresRouter calendarTabs={tabs} />
      </Tabs.Root>
    </Box>
  );
};
