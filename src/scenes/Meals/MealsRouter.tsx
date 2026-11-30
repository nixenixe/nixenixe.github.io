import { Tabs } from "@chakra-ui/react";
import { Navigate, Route, Routes } from "react-router-dom";
import { routes } from "@/routes";
import { RecipesPage } from "./RecipesPage";
import { MealPlannerPage } from "./MealPlannerPage";

export const MealsRouter = () => {
  return (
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
  );
};
