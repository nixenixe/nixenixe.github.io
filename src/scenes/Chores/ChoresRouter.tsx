import { Tabs } from "@chakra-ui/react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { routes } from "@/routes";
import { RouteBoundary } from "@/components/RouteBoundary";
import { lazy, type ReactNode } from "react";

const ChoreListPage = lazy(() => import("./ChoreListPage").then(({ ChoreListPage }) => ({ default: ChoreListPage })));
const ChoreCalendarPage = lazy(() => import("./ChoreCalendarPage").then(({ ChoreCalendarPage }) => ({ default: ChoreCalendarPage })));
const ChoreStatisticsPage = lazy(() => import("./ChoreStatisticsPage").then(({ ChoreStatisticsPage }) => ({ default: ChoreStatisticsPage })));

export const ChoresRouter = ({ calendarTabs }: { calendarTabs?: ReactNode } = {}) => {
  const { pathname } = useLocation();

  return (
    <RouteBoundary resetKey={pathname}>
      <Routes>
        <Route path="calendar" element={
          <Tabs.Content value="calendar" display="flex" flexDirection="column" flex="1" minW="0" padding="0">
            <ChoreCalendarPage tabs={calendarTabs} />
          </Tabs.Content>
        } />
        <Route path="list" element={
          <Tabs.Content value="list">
            <ChoreListPage />
          </Tabs.Content>
        } />
        <Route path="statistics" element={
          <Tabs.Content value="statistics">
            <ChoreStatisticsPage />
          </Tabs.Content>
        } />
        <Route path="*" element={<Navigate to={routes.HOME} replace />} />
      </Routes>
    </RouteBoundary>
  );
};
