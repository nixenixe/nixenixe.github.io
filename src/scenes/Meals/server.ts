import { supabase } from "@/supabaseClient";
import type { FetchResult, FetchResultWithData } from "@/types";
import type {
  RecipeWithIngredients,
  RecipeInput,
  Recipe,
  Ingredient,
  IngredientInput,
  MealPlanEntryWithRecipe,
  MealPlanEntryInput,
  MealPlanEntry,
  WeeklyEssentialWithIngredient,
  WeeklyEssentialInput,
  ShoppingListWithItems,
  ShoppingListItem,
  ShoppingListItemInput,
  TodoistExportResult,
} from "./types";

export async function getRecipes(
  archived = false,
): Promise<FetchResultWithData<RecipeWithIngredients[]>> {
  const { data, error } = await supabase
    .from("recipes")
    .select(
      `
      *,
      recipe_ingredients (
        *,
        ingredients (*)
      )
    `,
    )
    .eq("archived", archived)
    .order("title")
    .order("position", {
      referencedTable: "recipe_ingredients",
      ascending: true,
    });

  if (error) {
    return "ERROR";
  }

  return data as RecipeWithIngredients[];
}

export async function getRecipe(
  id: string,
): Promise<FetchResultWithData<RecipeWithIngredients>> {
  const { data, error } = await supabase
    .from("recipes")
    .select(
      `
      *,
      recipe_ingredients (
        *,
        ingredients (*)
      )
    `,
    )
    .eq("id", id)
    .order("position", {
      referencedTable: "recipe_ingredients",
      ascending: true,
    })
    .single();

  if (error) {
    return "ERROR";
  }

  return data as RecipeWithIngredients;
}

export async function createRecipe(values: RecipeInput): Promise<FetchResult> {
  const { ingredients, ...recipe } = values;

  const { error } = await supabase.rpc("save_recipe", {
    p_recipe: recipe,
    p_ingredients: ingredients,
  });

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function updateRecipe(
  id: string,
  values: RecipeInput,
): Promise<FetchResult> {
  const { ingredients, ...recipe } = values;

  const { error } = await supabase.rpc("save_recipe", {
    p_recipe_id: id,
    p_recipe: recipe,
    p_ingredients: ingredients,
  });

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function deleteRecipe(id: string): Promise<FetchResult> {
  const { error } = await supabase.from("recipes").delete().eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function setRecipeArchived(
  id: string,
  archived: boolean,
): Promise<FetchResultWithData<Recipe>> {
  const { data, error } = await supabase
    .from("recipes")
    .update({
      archived,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as Recipe;
}

export async function setRecipeFavorite(
  id: string,
  favorite: boolean,
): Promise<FetchResultWithData<Recipe>> {
  const { data, error } = await supabase
    .from("recipes")
    .update({
      favorite,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as Recipe;
}

export async function getIngredients(): Promise<
  FetchResultWithData<Ingredient[]>
> {
  const { data, error } = await supabase
    .from("ingredients")
    .select("*")
    .order("name");

  if (error) {
    return "ERROR";
  }

  return data as Ingredient[];
}

export async function createIngredient(
  values: IngredientInput,
): Promise<FetchResultWithData<Ingredient>> {
  const { data, error } = await supabase
    .from("ingredients")
    .insert({
      ...values,
      name: values.name.trim(),
    })
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as Ingredient;
}

export async function updateIngredient(
  id: string,
  values: IngredientInput,
): Promise<FetchResultWithData<Ingredient>> {
  const { data, error } = await supabase
    .from("ingredients")
    .update({
      ...values,
      name: values.name.trim(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as Ingredient;
}

export async function deleteIngredient(id: string): Promise<FetchResult> {
  const { error } = await supabase.from("ingredients").delete().eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getMealPlan(startDate: string, endDate: string): Promise<FetchResultWithData<MealPlanEntryWithRecipe[]>> {
  const { data, error } = await supabase
    .from("meal_plan_entries")
    .select(
      `
      *,
      recipes (
        *,
        recipe_ingredients (
          *,
          ingredients (*)
        )
      )
    `,
    )
    .gte("meal_date", startDate)
    .lte("meal_date", endDate)
    .order("meal_date", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return "ERROR";
  }

  return data as MealPlanEntryWithRecipe[];
}

export async function createMealPlanEntry(values: MealPlanEntryInput): Promise<FetchResultWithData<MealPlanEntry>> {
  const { data, error } = await supabase
    .from("meal_plan_entries")
    .insert({
      ...values,
      recipe_id: values.recipe_id,
      title: values.title,
    })
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as MealPlanEntry;
}

export async function updateMealPlanEntry(
  id: string,
  values: MealPlanEntryInput,
): Promise<FetchResultWithData<MealPlanEntry>> {
  const { data, error } = await supabase
    .from("meal_plan_entries")
    .update({
      ...values,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as MealPlanEntry;
}

export async function deleteMealPlanEntry(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("meal_plan_entries")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getWeeklyEssentials(): Promise<FetchResultWithData<WeeklyEssentialWithIngredient[]>> {
  const { data, error } = await supabase
    .from("weekly_essentials")
    .select("*, ingredients(*)")
    .order("created_at");

  if (error) {
    return "ERROR";
  }

  return data as WeeklyEssentialWithIngredient[];
}

export async function createWeeklyEssential(
  values: WeeklyEssentialInput,
): Promise<FetchResultWithData<WeeklyEssentialWithIngredient>> {
  const { data, error } = await supabase
    .from("weekly_essentials")
    .insert(values)
    .select("*, ingredients(*)")
    .single();

  if (error) {
    return "ERROR";
  }

  return data as WeeklyEssentialWithIngredient;
}

export async function updateWeeklyEssential(
  id: string,
  values: Partial<WeeklyEssentialInput>,
): Promise<FetchResultWithData<WeeklyEssentialWithIngredient>> {
  const { data, error } = await supabase
    .from("weekly_essentials")
    .update(values)
    .eq("id", id)
    .select("*, ingredients(*)")
    .single();

  if (error) {
    return "ERROR";
  }

  return data as WeeklyEssentialWithIngredient;
}

export async function deleteWeeklyEssential(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("weekly_essentials")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getShoppingList(weekStart: string): Promise<FetchResultWithData<ShoppingListWithItems | null>> {
  const { data, error } = await supabase
    .from("shopping_lists")
    .select("*, shopping_list_items(*)")
    .eq("week_start", weekStart)
    .order("category", {
      referencedTable: "shopping_list_items",
    })
    .order("name", {
      referencedTable: "shopping_list_items",
    })
    .maybeSingle();

  if (error) {
    return "ERROR";
  }

  return data as ShoppingListWithItems | null;
}

export async function getShoppingLists(): Promise<FetchResultWithData<ShoppingListWithItems[]>> {
  const { data, error } = await supabase
    .from("shopping_lists")
    .select("*, shopping_list_items(*)")
    .order("week_start", { ascending: false });

  if (error) {
    return "ERROR";
  }

  return data as ShoppingListWithItems[];
}

export async function setShoppingListItemChecked(
  id: string,
  checked: boolean,
): Promise<FetchResultWithData<ShoppingListItem>> {
  const { data, error } = await supabase
    .from("shopping_list_items")
    .update({
      checked,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as ShoppingListItem;
}

export async function deleteShoppingListItem(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("shopping_list_items")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function deleteShoppingList(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("shopping_lists")
    .delete()
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function syncShoppingList(
  weekStart: string,
): Promise<FetchResult> {
  const { error } = await supabase.rpc(
    "sync_shopping_list",
    {
      p_week_start: weekStart,
    },
  );

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getOrCreateShoppingList(
  weekStart: string,
): Promise<FetchResultWithData<ShoppingListWithItems | null>> {
  const existingList = await getShoppingList(weekStart);

  if (existingList !== null) {
    return existingList;
  }

  const result = await syncShoppingList(weekStart);
  if (result === "ERROR") {
    return "ERROR";
  }

  return getShoppingList(weekStart);
}

export async function addShoppingListItem(
  shoppingListId: string,
  values: ShoppingListItemInput,
): Promise<FetchResultWithData<ShoppingListItem>> {
  const { data, error } = await supabase
    .from("shopping_list_items")
    .insert({
      ...values,
      name: values.name.trim(),
      shopping_list_id: shoppingListId,
      manual_quantity: values.quantity,
      generated_quantity: null,
      generated_key: null,
      source: "MANUAL",
    })
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as ShoppingListItem;
}

export async function setShoppingItemManualQuantity(
  itemId: string,
  quantity: number,
): Promise<FetchResult> {
  const { error } = await supabase.rpc(
    "set_shopping_item_manual_quantity",
    {
      p_item_id: itemId,
      p_quantity: quantity,
    },
  );

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function updateShoppingListItem(
  id: string,
  values: Partial<ShoppingListItemInput>,
): Promise<FetchResultWithData<ShoppingListItem>> {
  const { data, error } = await supabase
    .from("shopping_list_items")
    .update({
      ...values,
      ...(values.quantity !== undefined
        ? { manual_quantity: values.quantity }
        : {}),
    })
    .eq("id", id)
    .is("generated_key", null)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data as ShoppingListItem;
}

export async function exportShoppingListToTodoist(
  shoppingListId: string,
): Promise<FetchResultWithData<TodoistExportResult>> {
  const { data, error } =
    await supabase.functions.invoke<TodoistExportResult>(
      "export-shopping-list",
      {
        body: {
          shopping_list_id: shoppingListId,
        },
      },
    );

  if (error) {
    return "ERROR";
  }

  if (!data) {
    return "ERROR";
  }

  return data;
}
