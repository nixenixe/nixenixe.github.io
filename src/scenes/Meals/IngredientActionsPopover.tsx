import { toaster } from "@/components/ui/toaster-store";
import { Button, Field, HStack, IconButton, Input, Popover, Portal } from "@chakra-ui/react";
import { useState, type RefObject } from "react";
import { useForm } from "react-hook-form";
import { LuPencil, LuTrash2 } from "react-icons/lu";
import { deleteIngredient, updateIngredient } from "./server";
import type { Ingredient } from "./types";

interface IngredientActionsPopoverProps {
  ingredient: Ingredient;
  disabled: boolean;
  activeAction: string | null;
  onActionChange: (action: string | null) => void;
  onUpdated: (ingredient: Ingredient) => void;
  onDeleted: (id: string) => void;
  onBusyChange: (busy: boolean) => void;
  portalRef: RefObject<HTMLDivElement | null>;
}

export const IngredientActionsPopover = ({
  ingredient,
  disabled,
  activeAction,
  onActionChange,
  onUpdated,
  onDeleted,
  onBusyChange,
  portalRef,
}: IngredientActionsPopoverProps) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ name: string }>({ defaultValues: { name: ingredient.name } });
  const isSaving = isSubmitting || isDeleting;

  const onSave = async ({ name }: { name: string }) => {
    onBusyChange(true);
    try {
      const result = await updateIngredient(ingredient.id, { name: name.trim() })
        .catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't update ingredient. Please try again later.", type: "error" });
        return;
      }
      onActionChange(null);
      onUpdated(result);
      toaster.create({ title: "Ingredient updated successfully.", type: "success" });
    } finally {
      onBusyChange(false);
    }
  };

  const onDelete = async () => {
    setIsDeleting(true);
    onBusyChange(true);
    try {
      const result = await deleteIngredient(ingredient.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete ingredient. Please try again later.", type: "error" });
        return;
      }
      onActionChange(null);
      onDeleted(ingredient.id);
      toaster.create({ title: "Ingredient deleted successfully.", type: "success" });
    } finally {
      setIsDeleting(false);
      onBusyChange(false);
    }
  };

  return (
    <HStack gap="1" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
      {(["edit", "delete"] as const).map((action) => {
        const actionKey = `${ingredient.id}:${action}`;
        const isEdit = action === "edit";
        return (
          <Popover.Root
            key={action}
            open={activeAction === actionKey}
            onOpenChange={({ open }) => {
              if (isSaving) return;
              if (open) {
                reset({ name: ingredient.name });
                onActionChange(actionKey);
              } else if (activeAction === actionKey) {
                onActionChange(null);
              }
            }}
            positioning={{ placement: "bottom-end", strategy: "fixed", hideWhenDetached: true }}
            closeOnEscape={!isSaving}
            closeOnInteractOutside={!isSaving}
            lazyMount
            unmountOnExit
          >
            <Popover.Trigger asChild>
              <IconButton
                type="button"
                aria-label={`${isEdit ? "Edit" : "Delete"} ${ingredient.name}`}
                title={isEdit ? "Edit ingredient" : "Delete ingredient"}
                variant="ghost"
                size="xs"
                disabled={disabled}
              >
                {isEdit ? <LuPencil aria-hidden="true" /> : <LuTrash2 aria-hidden="true" />}
              </IconButton>
            </Popover.Trigger>
            <Portal container={portalRef}>
              <Popover.Positioner>
                <Popover.Content>
                  <Popover.Arrow />
                  <Popover.Body>
                    <Popover.Title fontWeight="bold">{isEdit ? "Edit ingredient" : "Delete ingredient"}</Popover.Title>
                    {isEdit ? (
                      <Field.Root invalid={!!errors.name} required marginTop="3">
                        <Field.Label>Name</Field.Label>
                        <Input
                          disabled={disabled || isSaving}
                          {...register("name", {
                            validate: (value) => !!value.trim() || "Name is required",
                          })}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              event.stopPropagation();
                              if (!disabled && !isSaving) void handleSubmit(onSave)();
                            }
                          }}
                        />
                        <Field.ErrorText>{errors.name?.message}</Field.ErrorText>
                      </Field.Root>
                    ) : (
                      <Popover.Description marginTop="3">
                        Delete "{ingredient.name}"? This cannot be undone.
                      </Popover.Description>
                    )}
                    <HStack justifyContent="end" marginTop="4">
                      <Popover.CloseTrigger asChild>
                        <Button type="button" variant="outline" size="sm" disabled={disabled || isSaving}>
                          Cancel
                        </Button>
                      </Popover.CloseTrigger>
                      <Button
                        type="button"
                        size="sm"
                        colorPalette={isEdit ? undefined : "red"}
                        loading={isSaving}
                        disabled={disabled || isSaving}
                        onClick={isEdit ? handleSubmit(onSave) : onDelete}
                      >
                        {isEdit ? "Save" : "Delete"}
                      </Button>
                    </HStack>
                  </Popover.Body>
                </Popover.Content>
              </Popover.Positioner>
            </Portal>
          </Popover.Root>
        );
      })}
    </HStack>
  );
};
