import { Tabs } from "@chakra-ui/react";
import { lazy } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { routes } from "@/routes";
import { RouteBoundary } from "@/components/RouteBoundary";

const RecipesPage = lazy(() => import("./RecipesPage").then(({ RecipesPage }) => ({ default: RecipesPage })));
const MealPlannerPage = lazy(() => import("./MealPlannerPage").then(({ MealPlannerPage }) => ({ default: MealPlannerPage })));

export const MealsRouter = () => {
  const { pathname } = useLocation();

  return (
    <RouteBoundary resetKey={pathname}>
      <Routes>
        <Route
          path="planner"
          element={
            <Tabs.Content value="planner">
              <MealPlannerPage />
            </Tabs.Content>
          }
        />
        <Route
          path="recipes"
          element={
            <Tabs.Content value="recipes">
              <RecipesPage />
            </Tabs.Content>
          }
        />
        <Route path="*" element={<Navigate to={routes.MEALS.PLANNER} replace />} />
      </Routes>
    </RouteBoundary>
  );
};
