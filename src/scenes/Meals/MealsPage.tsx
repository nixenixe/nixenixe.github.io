import { Box, Tabs } from "@chakra-ui/react";
import { useMatch, useNavigate } from "react-router-dom";
import { routes } from "@/routes";
import { MealsRouter } from "./MealsRouter";
import { PageHeader } from "@/components/PageHeader";
import { useContext } from "react";
import { UserContext } from "@/types";
import { canAccessScene, sceneConfig } from "@/navigation";

export const MealsPage = () => {
  const navigate = useNavigate();
  const recipesMatch = useMatch(routes.MEALS.RECIPES);
  const userContext = useContext(UserContext);

  return (
    <Box>
      <PageHeader title="Meals" />
      <Tabs.Root
        value={recipesMatch ? "recipes" : "planner"}
        onValueChange={({ value }) =>
          navigate(value === "recipes" ? routes.MEALS.RECIPES : routes.MEALS.PLANNER)
        }
      >
        <Tabs.List marginBottom="6">
          {canAccessScene(sceneConfig.meals, userContext?.user, routes.MEALS.PLANNER) && <Tabs.Trigger value="planner">Meal planner</Tabs.Trigger>}
          {canAccessScene(sceneConfig.meals, userContext?.user, routes.MEALS.RECIPES) && <Tabs.Trigger value="recipes">Recipes</Tabs.Trigger>}
        </Tabs.List>
        <MealsRouter />
      </Tabs.Root>
    </Box>
  );
};
