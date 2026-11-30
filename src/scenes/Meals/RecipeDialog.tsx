import { toaster } from "@/components/ui/toaster-store";
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  HStack,
  IconButton,
  Input,
  Portal,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { LuPencil, LuTrash2 } from "react-icons/lu";
import { useFieldArray, useForm, type SubmitHandler } from "react-hook-form";
import { IngredientCombobox } from "./IngredientCombobox";
import { createIngredient, createRecipe, getIngredients, updateRecipe } from "./server";
import type { Ingredient, RecipeInput, RecipeWithIngredients } from "./types";

const defaultValues = (recipe?: RecipeWithIngredients): RecipeInput => {
  if (!recipe) return { title: "", servings: 1, ingredients: [] };
  return {
    title: recipe.title,
    servings: recipe.servings,
    description: recipe.description,
    instructions: recipe.instructions,
    category: recipe.category,
    duration_minutes: recipe.duration_minutes,
    source_url: recipe.source_url,
    ingredients: recipe.recipe_ingredients.map(({ ingredient_id, quantity, unit, notes }) => ({
      ingredient_id,
      quantity,
      unit,
      notes,
    })),
  };
};

const optionalText = (value: string | null | undefined) => value?.trim() || null;
const optionalNumber = (value: string | null | undefined) =>
  value == null || value === "" ? null : Number(value);

interface RecipeDialogProps {
  refreshRecipes: () => void;
  recipe?: RecipeWithIngredients;
  disabled?: boolean;
}

export const RecipeDialog = ({ refreshRecipes, recipe, disabled = false }: RecipeDialogProps) => {
  const [open, setOpen] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>(
    () => recipe?.recipe_ingredients.map(({ ingredients }) => ingredients) ?? [],
  );
  const [loadingIngredients, setLoadingIngredients] = useState(true);
  const [ingredientsError, setIngredientsError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [creatingIngredient, setCreatingIngredient] = useState(false);
  const [modifyingIngredient, setModifyingIngredient] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RecipeInput>({ defaultValues: defaultValues(recipe) });
  const { fields, append, remove } = useFieldArray({ control, name: "ingredients" });
  const isBusy = isSubmitting || creatingIngredient || modifyingIngredient;

  useEffect(() => {
    if (!open) return;
    let active = true;
    getIngredients().then(
      (data) => {
        if (!active) return;
        if (data === "ERROR") {
          setIngredientsError(true);
        } else {
          setIngredients(data);
        }
        setLoadingIngredients(false);
      },
      () => {
        if (!active) return;
        setIngredientsError(true);
        setLoadingIngredients(false);
      },
    );
    return () => {
      active = false;
    };
  }, [open, loadAttempt]);

  const addIngredient = (ingredient: Ingredient) => {
    if (fields.some((field) => field.ingredient_id === ingredient.id)) return;
    append({ ingredient_id: ingredient.id, quantity: null, unit: null });
  };

  const onCreateIngredient = async (name: string) => {
    setCreatingIngredient(true);
    try {
      const ingredient = await createIngredient({ name }).catch(() => "ERROR" as const);
      if (ingredient === "ERROR") {
        toaster.create({
          title: "Couldn't create ingredient. Please try again later.",
          type: "error",
        });
        return false;
      }
      setIngredients((ingredients) =>
        [...ingredients, ingredient].sort((a, b) => a.name.localeCompare(b.name)),
      );
      addIngredient(ingredient);
      return true;
    } finally {
      setCreatingIngredient(false);
    }
  };

  const onSubmit: SubmitHandler<RecipeInput> = async (values) => {
    if (creatingIngredient || modifyingIngredient || loadingIngredients || ingredientsError) return;
    const recipeValues = { ...values, title: values.title.trim() };
    const result = await (recipe
      ? updateRecipe(recipe.id, recipeValues)
      : createRecipe(recipeValues)).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({
        title: recipe
          ? "Couldn't update recipe. Please try again later."
          : "Couldn't add recipe. Please try again later.",
        type: "error",
      });
      return;
    }
    setOpen(false);
    reset(defaultValues(recipe));
    toaster.create({
      title: recipe ? "Recipe updated successfully." : "Recipe added successfully.",
      type: "success",
    });
    refreshRecipes();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isBusy) return;
        setOpen(open);
        reset(defaultValues(recipe));
        if (open) {
          setLoadingIngredients(true);
          setIngredientsError(false);
        }
      }}
      closeOnEscape={!isBusy}
      closeOnInteractOutside={!isBusy}
      placement="center"
      motionPreset="slide-in-bottom"
      size="lg"
      scrollBehavior="inside"
    >
      <Dialog.Trigger asChild>
        {recipe ? (
          <IconButton
            type="button"
            aria-label={`Edit ${recipe.title}`}
            title="Edit recipe"
            variant="ghost"
            size="sm"
            disabled={disabled}
          >
            <LuPencil aria-hidden="true" />
          </IconButton>
        ) : (
          <Button alignSelf="start" disabled={disabled}>Add recipe</Button>
        )}
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form noValidate onSubmit={handleSubmit(onSubmit)}>
              <Dialog.Header>
                <Dialog.Title>{recipe ? "Edit recipe" : "Add recipe"}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body maxH="60vh" overflowY="auto">
                <VStack gap="4" align="stretch">
                  <Field.Root invalid={!!errors.title} required>
                    <Field.Label>Title</Field.Label>
                    <Input
                      disabled={isBusy}
                      {...register("title", {
                        validate: (value) => !!value.trim() || "Title is required",
                      })}
                    />
                    <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                  </Field.Root>
                  <Field.Root invalid={!!errors.servings} required>
                    <Field.Label>Servings</Field.Label>
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      disabled={isBusy}
                      {...register("servings", {
                        valueAsNumber: true,
                        validate: (value) =>
                          (Number.isInteger(value) && value > 0) ||
                          "Servings must be a positive whole number",
                      })}
                    />
                    <Field.ErrorText>{errors.servings?.message}</Field.ErrorText>
                  </Field.Root>
                  {loadingIngredients && (
                    <HStack role="status" fontSize="sm" color="fg.muted">
                      <Spinner size="sm" aria-hidden="true" />
                      <Text>Loading ingredients...</Text>
                    </HStack>
                  )}
                  {creatingIngredient && (
                    <HStack role="status" fontSize="sm" color="fg.muted">
                      <Spinner size="sm" aria-hidden="true" />
                      <Text>Creating ingredient...</Text>
                    </HStack>
                  )}
                  {ingredientsError && (
                    <VStack align="start">
                      <Text role="alert" color="fg.error">Couldn't load ingredients. Please try again.</Text>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setLoadingIngredients(true);
                          setIngredientsError(false);
                          setLoadAttempt((attempt) => attempt + 1);
                        }}
                      >
                        Retry
                      </Button>
                    </VStack>
                  )}
                  <IngredientCombobox
                    key={String(open)}
                    ingredients={ingredients}
                    selectedIds={fields.map((field) => field.ingredient_id)}
                    disabled={isBusy || loadingIngredients || ingredientsError}
                    onSelect={addIngredient}
                    onCreate={onCreateIngredient}
                    onUpdated={(updated) => {
                      setIngredients((ingredients) =>
                        ingredients
                          .map((ingredient) => ingredient.id === updated.id ? updated : ingredient)
                          .sort((a, b) => a.name.localeCompare(b.name)),
                      );
                      refreshRecipes();
                    }}
                    onDeleted={(id) => {
                      setIngredients((ingredients) => ingredients.filter((ingredient) => ingredient.id !== id));
                      const index = fields.findIndex((field) => field.ingredient_id === id);
                      if (index !== -1) remove(index);
                      refreshRecipes();
                    }}
                    onBusyChange={setModifyingIngredient}
                  />
                  {creatingIngredient && <Text role="status">Creating ingredient...</Text>}
                  {fields.map((field, index) => {
                    const ingredient = ingredients.find((ingredient) => ingredient.id === field.ingredient_id);
                    return (
                      <HStack key={field.id} gap={{ base: "2", md: "3" }} align="start">
                        <Text
                          fontWeight="medium"
                          flex="1"
                          minW="0"
                          marginTop="7"
                          truncate
                          title={ingredient?.name}
                        >
                          {ingredient?.name}
                        </Text>
                        <Field.Root
                          invalid={!!errors.ingredients?.[index]?.quantity}
                          width={{ base: "70px", md: "110px" }}
                          flexShrink="0"
                        >
                          <Field.Label>Quantity</Field.Label>
                          <Input
                            type="number"
                            min={0}
                            step="any"
                            aria-label={`${ingredient?.name} quantity`}
                            disabled={isBusy}
                            {...register(`ingredients.${index}.quantity`, {
                              setValueAs: optionalNumber,
                              validate: (value) =>
                                value === null || (Number.isFinite(value) && value > 0) ||
                                "Quantity must be greater than zero",
                            })}
                          />
                          <Field.ErrorText>{errors.ingredients?.[index]?.quantity?.message}</Field.ErrorText>
                        </Field.Root>
                        <Field.Root width={{ base: "70px", md: "110px" }} flexShrink="0">
                          <Field.Label>Unit</Field.Label>
                          <Input
                            placeholder="e.g. g, ml, tbsp"
                            aria-label={`${ingredient?.name} unit`}
                            disabled={isBusy}
                            {...register(`ingredients.${index}.unit`, { setValueAs: optionalText })}
                          />
                        </Field.Root>
                        <IconButton
                          type="button"
                          variant="outline"
                          marginTop="7"
                          flexShrink="0"
                          aria-label={`Remove ${ingredient?.name}`}
                          title={`Remove ${ingredient?.name}`}
                          disabled={isBusy}
                          onClick={() => remove(index)}
                        >
                          <LuTrash2 aria-hidden="true" />
                        </IconButton>
                      </HStack>
                    );
                  })}
                </VStack>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button type="button" variant="outline" disabled={isBusy}>Cancel</Button>
                </Dialog.ActionTrigger>
                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={isBusy || loadingIngredients || ingredientsError}
                >
                  {recipe ? "Save changes" : "Add recipe"}
                </Button>
              </Dialog.Footer>
            </form>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={isBusy} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
