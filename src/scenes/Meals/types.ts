export type Ingredient = {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  pantry_staple: boolean;
  created_at: string;
};

export type RecipeIngredient = {
  id: string;
  user_id: string;
  recipe_id: string;
  ingredient_id: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  position: number;
};

export type Recipe = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  category: string | null;
  servings: number;
  duration_minutes: number | null;
  source_url: string | null;
  favorite: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

export type RecipeIngredientWithDetails = RecipeIngredient & {
  ingredients: Ingredient;
};

export type RecipeWithIngredients = Recipe & {
  recipe_ingredients: RecipeIngredientWithDetails[];
};

export type RecipeIngredientInput = {
  ingredient_id: string;
  quantity: number | null;
  unit: string | null;
  notes?: string | null;
};

export type RecipeInput = {
  title: string;
  description?: string | null;
  instructions?: string | null;
  category?: string | null;
  servings: number;
  duration_minutes?: number | null;
  source_url?: string | null;
  ingredients: RecipeIngredientInput[];
};

export type IngredientInput = {
  name: string;
  category?: string | null;
  pantry_staple?: boolean;
};

export type MealType = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK";

export type MealPlanEntry = {
  id: string;
  user_id: string;
  meal_date: string;
  meal_type: MealType;
  recipe_id: string | null;
  title: string | null;
  servings: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type MealPlanEntryWithRecipe = MealPlanEntry & {
  recipes: RecipeWithIngredients | null;
};

export type MealPlanEntryInput = {
  meal_date: string;
  meal_type: MealType;
  servings: number;
  notes?: string | null;
} & (
  | {
      recipe_id: string;
      title: null;
    }
  | {
      recipe_id: null;
      title: string;
    }
);

export type WeeklyEssential = {
  id: string;
  user_id: string;
  ingredient_id: string;
  quantity: number;
  unit: string | null;
  active: boolean;
  created_at: string;
};

export type WeeklyEssentialWithIngredient = WeeklyEssential & {
  ingredients: Ingredient;
};

export type WeeklyEssentialInput = {
  ingredient_id: string;
  quantity: number;
  unit: string | null;
  active?: boolean;
};

export type ShoppingListItemSource =
  | "RECIPE"
  | "WEEKLY_ESSENTIAL"
  | "MANUAL"
  | "COMBINED";

export type ShoppingList = {
  id: string;
  user_id: string;
  week_start: string;
  created_at: string;
  updated_at: string;
};

export type ShoppingListWithItems = ShoppingList & {
  shopping_list_items: ShoppingListItem[];
};

export type ShoppingListItemInput = {
  name: string;
  category: string | null;
  quantity: number | null;
  unit: string | null;
};

export type ShoppingListItem = {
  id: string;
  user_id: string;
  shopping_list_id: string;

  ingredient_id: string | null;
  generated_key: string | null;

  name: string;
  category: string | null;

  quantity: number | null;
  generated_quantity: number | null;
  manual_quantity: number | null;
  unit: string | null;

  checked: boolean;
  source: ShoppingListItemSource;
  created_at: string;

  todoist_task_id: string | null;
  todoist_exported_at: string | null;

  essential_quantity: number | null;
};

export type TodoistExportResult = {
  success: boolean;
  created: number;
  updated: number;
  failed: {
    itemId: string;
    name: string;
  }[];
};
