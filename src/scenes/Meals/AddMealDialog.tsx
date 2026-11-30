import { toaster } from "@/components/ui/toaster";
import {
  Button, CloseButton, Combobox, createListCollection, Dialog, Field, HStack, IconButton, Input, NativeSelect, Portal, Spinner, Text, VStack,
} from "@chakra-ui/react";
import moment from "moment";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { LuChevronDown, LuPencil, LuPlus } from "react-icons/lu";
import { createMealPlanEntry, getRecipes, updateMealPlanEntry } from "./server";
import type { MealPlanEntryInput, MealPlanEntryWithRecipe, MealType, RecipeWithIngredients } from "./types";

interface AddMealDialogProps {
  date: string;
  onAdded: () => void;
  meal?: MealPlanEntryWithRecipe;
  disabled?: boolean;
}

interface MealForm {
  meal_date: string;
  title: string;
  meal_type: MealType;
  servings: number;
}

const defaultValues = (date: string, meal?: MealPlanEntryWithRecipe): MealForm => ({
  meal_date: meal?.meal_date ?? date,
  title: meal?.recipes?.title ?? meal?.title ?? "",
  meal_type: meal?.meal_type ?? "DINNER",
  servings: meal?.servings ?? 1,
});

export const AddMealDialog = ({ date, onAdded, meal, disabled = false }: AddMealDialogProps) => {
  const [open, setOpen] = useState(false);
  const [recipes, setRecipes] = useState<RecipeWithIngredients[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(meal?.recipe_id ?? null);
  const {
    register, control, handleSubmit, reset, setValue,
    formState: { errors, isSubmitting },
  } = useForm<MealForm>({
    defaultValues: defaultValues(date, meal),
    shouldUnregister: true,
  });

  useEffect(() => {
    if (!open) return;
    let active = true;
    getRecipes().then(
      (result) => {
        if (!active) return;
        if (result === "ERROR") setLoadError(true);
        else setRecipes(result);
      },
      () => {
        if (active) setLoadError(true);
      },
    );
    return () => { active = false; };
  }, [open, loadAttempt]);

  const onSubmit = async (values: MealForm) => {
    const valuesToSave: MealPlanEntryInput = {
        meal_date: meal ? values.meal_date : date,
        meal_type: values.meal_type,
        servings: values.servings,
        ...(meal ? { notes: meal.notes } : {}),
        ...(selectedRecipeId
          ? { recipe_id: selectedRecipeId, title: null }
          : { recipe_id: null, title: values.title.trim() }),
      };
    const result = await (meal
      ? updateMealPlanEntry(meal.id, valuesToSave)
      : createMealPlanEntry(valuesToSave)).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({ title: meal ? "Couldn't update meal. Please try again later." : "Couldn't add meal. Please try again later.", type: "error" });
      return;
    }
    setOpen(false);
    toaster.create({ title: meal ? "Meal updated successfully." : "Meal added successfully.", type: "success" });
    onAdded();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isSubmitting) return;
        setOpen(open);
        if (open) {
          reset(defaultValues(date, meal));
          setSelectedRecipeId(meal?.recipe_id ?? null);
          setRecipes(null);
          setLoadError(false);
        }
      }}
      closeOnEscape={!isSubmitting}
      closeOnInteractOutside={!isSubmitting}
      placement="center"
    >
      <Dialog.Trigger asChild>
        {meal ? (
          <IconButton
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled || isSubmitting}
            aria-label={`Edit ${meal.recipes?.title ?? meal.title ?? "meal"} for ${moment(date).format("dddd D MMM YYYY")}`}
            title="Edit meal"
          >
            <LuPencil aria-hidden="true" />
          </IconButton>
        ) : (
        <Button type="button" variant="outline" size="sm" disabled={disabled || isSubmitting} aria-label={`Add meal for ${moment(date).format("dddd D MMM YYYY")}`}>
          <LuPlus aria-hidden="true" />
          Add meal
        </Button>
        )}
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form noValidate onSubmit={handleSubmit(onSubmit)}>
              <Dialog.Header>
                <VStack align="start" gap="1">
                  <Dialog.Title>{meal ? "Edit meal" : "Add meal"}</Dialog.Title>
                  <Dialog.Description>{moment(date).format("dddd D MMM YYYY")}</Dialog.Description>
                </VStack>
              </Dialog.Header>
              <Dialog.Body>
                <VStack align="stretch" gap="4">
                  {meal && (
                    <Field.Root invalid={!!errors.meal_date} required>
                      <Field.Label>Date</Field.Label>
                      <Input type="date" disabled={isSubmitting} {...register("meal_date", {
                        validate: (value) => moment(value, "YYYY-MM-DD", true).isValid() || "Enter a valid date",
                      })} />
                      <Field.ErrorText>{errors.meal_date?.message}</Field.ErrorText>
                    </Field.Root>
                  )}
                  <Field.Root invalid={!!errors.title} required>
                    <Controller
                      name="title"
                      control={control}
                      rules={{ validate: (value) => !!value.trim() || "Select a recipe or enter a meal" }}
                      render={({ field }) => {
                        const name = field.value.trim();
                        const items = (recipes ?? [])
                          .filter((recipe) => recipe.title.toLowerCase().includes(name.toLowerCase()))
                          .map((recipe) => ({ value: recipe.id, label: recipe.title, recipe }));
                        const collection = createListCollection({
                          items: [
                            ...items,
                            ...(name ? [{ value: "custom-meal", label: `Use "${name}" as free text`, recipe: null }] : []),
                          ],
                        });
                        return (
                          <Combobox.Root
                            collection={collection}
                            inputValue={field.value}
                            value={selectedRecipeId ? [selectedRecipeId] : []}
                            disabled={isSubmitting}
                            allowCustomValue
                            selectionBehavior="preserve"
                            openOnClick
                            onInputValueChange={({ inputValue, reason }) => {
                              if (reason !== "input-change" && reason !== "clear-trigger") return;
                              setSelectedRecipeId(null);
                              field.onChange(inputValue);
                            }}
                            onValueChange={({ value }) => {
                              const item = collection.find(value[0]);
                              if (!item) return;
                              setSelectedRecipeId(item.recipe?.id ?? null);
                              field.onChange(item.recipe ? item.recipe.title : name);
                              if (item.recipe) setValue("servings", item.recipe.servings, { shouldValidate: true });
                            }}
                            positioning={{ strategy: "fixed", hideWhenDetached: true }}
                          >
                            <Combobox.Label>Meal</Combobox.Label>
                            <Combobox.Control>
                              <Combobox.Input
                                ref={field.ref}
                                name={field.name}
                                onBlur={field.onBlur}
                                placeholder="Search recipes or type a meal..."
                              />
                              <Combobox.IndicatorGroup>
                                <Combobox.Trigger><LuChevronDown aria-hidden="true" /></Combobox.Trigger>
                              </Combobox.IndicatorGroup>
                            </Combobox.Control>
                            <Combobox.Positioner>
                              <Combobox.Content>
                                <Combobox.Empty>Type a meal or search for a recipe.</Combobox.Empty>
                                {collection.items.map((item) => (
                                  <Combobox.Item key={item.value} item={item}>
                                    <Combobox.ItemText>{item.label}</Combobox.ItemText>
                                    <Combobox.ItemIndicator />
                                  </Combobox.Item>
                                ))}
                              </Combobox.Content>
                            </Combobox.Positioner>
                          </Combobox.Root>
                        );
                      }}
                    />
                    <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                  </Field.Root>
                  {loadError ? (
                    <VStack align="start">
                      <Text role="alert" color="fg.error">Couldn't load recipes. You can still enter a meal, or retry.</Text>
                      <Button type="button" variant="outline" onClick={() => {
                        setLoadError(false);
                        setRecipes(null);
                        setLoadAttempt((attempt) => attempt + 1);
                      }}>Retry</Button>
                    </VStack>
                  ) : recipes === null ? (
                    <HStack role="status" fontSize="sm" color="fg.muted">
                      <Spinner size="sm" aria-hidden="true" />
                      <Text>Loading recipes...</Text>
                    </HStack>
                  ) : recipes.length === 0 ? (
                    <Text role="status">No recipes yet. Type a meal to add it as free text.</Text>
                  ) : null}
                      <Field.Root required>
                        <Field.Label>Meal type</Field.Label>
                        <NativeSelect.Root disabled={isSubmitting}>
                          <NativeSelect.Field {...register("meal_type")}>
                            <option value="BREAKFAST">Breakfast</option>
                            <option value="LUNCH">Lunch</option>
                            <option value="DINNER">Dinner</option>
                            <option value="SNACK">Snack</option>
                          </NativeSelect.Field>
                          <NativeSelect.Indicator />
                        </NativeSelect.Root>
                      </Field.Root>
                      <Field.Root invalid={!!errors.servings} required>
                        <Field.Label>Servings</Field.Label>
                        <Input type="number" min={1} step={1} disabled={isSubmitting} {...register("servings", {
                          valueAsNumber: true,
                          validate: (value) => (Number.isInteger(value) && value > 0) || "Servings must be a positive whole number",
                        })} />
                        <Field.ErrorText>{errors.servings?.message}</Field.ErrorText>
                      </Field.Root>
                </VStack>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button type="button" variant="outline" disabled={isSubmitting}>Cancel</Button>
                </Dialog.ActionTrigger>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={isSubmitting}
                >
                  {meal ? "Save changes" : "Add meal"}
                </Button>
              </Dialog.Footer>
            </form>
            <Dialog.CloseTrigger asChild><CloseButton size="sm" disabled={isSubmitting} /></Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
