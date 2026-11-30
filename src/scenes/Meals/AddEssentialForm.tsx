import { toaster } from "@/components/ui/toaster-store";
import { Button, Field, HStack, Input, Spinner, Text, VStack } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { createIngredient, createWeeklyEssential, getIngredients, updateWeeklyEssential } from "./server";
import { IngredientCombobox } from "./IngredientCombobox";
import type { FetchResultWithData } from "@/types";
import type { Ingredient, WeeklyEssentialWithIngredient } from "./types";

interface AddEssentialFormProps {
  existingIds: string[];
  essential?: WeeklyEssentialWithIngredient;
  onAdded: (essential: WeeklyEssentialWithIngredient) => void;
  onCancel: () => void;
  onBusyChange: (busy: boolean) => void;
  onIngredientUpdated: (ingredient: Ingredient) => void;
  onIngredientDeleted: (id: string) => void;
}

interface EssentialForm {
  ingredient_id: string;
  quantity: number;
  unit: string;
}

export const AddEssentialForm = ({
  existingIds, essential, onAdded, onCancel, onBusyChange, onIngredientUpdated, onIngredientDeleted,
}: AddEssentialFormProps) => {
  const [ingredients, setIngredients] = useState<FetchResultWithData<Ingredient[]> | null>(null);
  const [ingredientBusy, setIngredientBusy] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const {
    register, control, handleSubmit, setValue, getValues,
    formState: { errors, isSubmitting },
  } = useForm<EssentialForm>({
    defaultValues: {
      ingredient_id: essential?.ingredient_id ?? "",
      quantity: essential?.quantity ?? 1,
      unit: essential?.unit ?? "",
    },
  });
  const isBusy = isSubmitting || ingredientBusy;
  const onIngredientBusyChange = (busy: boolean) => {
    setIngredientBusy(busy);
    onBusyChange(busy);
  };

  useEffect(() => {
    let active = true;
    getIngredients().then(
      (result) => { if (active) setIngredients(result); },
      () => { if (active) setIngredients("ERROR"); },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  const available = Array.isArray(ingredients)
    ? ingredients.filter((ingredient) => !existingIds.includes(ingredient.id))
    : [];
  const onCreateIngredient = async (name: string) => {
    onIngredientBusyChange(true);
    try {
      const result = await createIngredient({ name }).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't create ingredient. Please try again later.", type: "error" });
        return false;
      }
      setIngredients((items) => Array.isArray(items)
        ? [...items, result].sort((a, b) => a.name.localeCompare(b.name))
        : [result]);
      setValue("ingredient_id", result.id, { shouldValidate: true });
      return true;
    } finally {
      onIngredientBusyChange(false);
    }
  };

  const onSubmit = async (values: EssentialForm) => {
    if (ingredientBusy) return;
    onBusyChange(true);
    try {
      const valuesToSave = {
        ...values,
        unit: values.unit.trim() || null,
        active: essential?.active ?? true,
      };
      const result = await (essential
        ? updateWeeklyEssential(essential.id, valuesToSave)
        : createWeeklyEssential(valuesToSave)).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: essential ? "Couldn't update essential. Please try again later." : "Couldn't add essential. Please try again later.",
          type: "error",
        });
        return;
      }
      toaster.create({ title: essential ? "Essential updated successfully." : "Essential added successfully.", type: "success" });
      onAdded(result);
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      <VStack align="stretch" gap="4" padding="4" borderWidth="1px" borderRadius="md">
        {ingredients === null ? (
          <HStack role="status" fontSize="sm" color="fg.muted">
            <Spinner size="sm" aria-hidden="true" />
            <Text>Loading ingredients...</Text>
          </HStack>
        ) : ingredients === "ERROR" ? (
          <VStack align="start">
            <Text role="alert" color="fg.error">Couldn't load ingredients.</Text>
            <Button type="button" variant="outline" size="sm" onClick={() => {
              setIngredients(null);
              setLoadAttempt((attempt) => attempt + 1);
            }}>Retry</Button>
          </VStack>
        ) : (
          <>
            <Field.Root invalid={!!errors.ingredient_id} required>
              <Controller
                name="ingredient_id"
                control={control}
                rules={{ required: "Select an ingredient" }}
                render={({ field }) => (
                  <VStack align="stretch" width="full" gap="2">
                    <IngredientCombobox
                      ingredients={ingredients}
                      selectedIds={existingIds}
                      selectedValue={field.value}
                      disabled={isBusy}
                      onSelect={(ingredient) => field.onChange(ingredient.id)}
                      onCreate={onCreateIngredient}
                      onUpdated={(updated) => {
                        setIngredients((items) => Array.isArray(items)
                          ? items.map((item) => item.id === updated.id ? updated : item)
                            .sort((a, b) => a.name.localeCompare(b.name))
                          : items);
                        onIngredientUpdated(updated);
                      }}
                      onDeleted={(id) => {
                        setIngredients((items) => Array.isArray(items) ? items.filter((item) => item.id !== id) : items);
                        if (getValues("ingredient_id") === id) {
                          setValue("ingredient_id", "", { shouldValidate: true });
                        }
                        onIngredientDeleted(id);
                      }}
                      onBusyChange={onIngredientBusyChange}
                    />
                    {field.value && (
                      <Text fontSize="sm" fontWeight="medium">
                        Selected: {ingredients.find((item) => item.id === field.value)?.name}
                      </Text>
                    )}
                  </VStack>
                )}
              />
              <Field.ErrorText>{errors.ingredient_id?.message}</Field.ErrorText>
            </Field.Root>
            <HStack align="start" gap="3">
              <Field.Root invalid={!!errors.quantity} required>
                <Field.Label>Quantity</Field.Label>
                <Input type="number" min={0} step="any" disabled={isBusy} {...register("quantity", {
                  valueAsNumber: true,
                  validate: (value) => (Number.isFinite(value) && value > 0) || "Quantity must be greater than zero",
                })} />
                <Field.ErrorText>{errors.quantity?.message}</Field.ErrorText>
              </Field.Root>
              <Field.Root>
                <Field.Label>Unit</Field.Label>
                <Input placeholder="e.g. g, ml, pcs" disabled={isBusy} {...register("unit")} />
              </Field.Root>
            </HStack>
          </>
        )}
        {ingredientBusy && (
          <HStack role="status" fontSize="sm" color="fg.muted">
            <Spinner size="sm" aria-hidden="true" />
            <Text>Saving ingredient...</Text>
          </HStack>
        )}
        <HStack justifyContent="end">
          <Button type="button" variant="outline" disabled={isBusy} onClick={onCancel}>Cancel</Button>
          <Button type="submit" loading={isSubmitting} disabled={isBusy || available.length === 0}>
            {essential ? "Save changes" : "Add essential"}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
};
