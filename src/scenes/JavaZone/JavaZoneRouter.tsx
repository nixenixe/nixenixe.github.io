import { lazy } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ProgramPage } from "./ProgramPage";
import { FavoritesPage } from "./FavoritesPage";
import { RouteBoundary } from "@/components/RouteBoundary";
import { routes } from "@/routes";
import type { Session } from "./type";

const CalendarPage = lazy(() => import("./CalendarPage").then(({ CalendarPage }) => ({ default: CalendarPage })));

interface JavaZoneRouterProps {
  sessions: Session[];
}

export const JavaZoneRouter = ({ sessions }: JavaZoneRouterProps) => {
  const { pathname } = useLocation();

  return (
    <RouteBoundary resetKey={pathname}>
      <Routes>
        <Route path="program" element={<ProgramPage sessions={sessions} />} />
        <Route path="favorites" element={<FavoritesPage sessions={sessions} />} />
        <Route path="calendar" element={<CalendarPage sessions={sessions} />} />
        <Route path="*" element={<Navigate to={routes.JAVAZONE.PROGRAM} replace />} />
      </Routes>
    </RouteBoundary>
  );
};