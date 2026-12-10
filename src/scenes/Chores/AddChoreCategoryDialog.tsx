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
} from "@chakra-ui/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { LuPencil, LuPlus } from "react-icons/lu";
import { createChoreCategory, updateChoreCategory } from "./server";
import type { ChoreCategory } from "./types";

interface AddChoreCategoryDialogProps {
  onAdded: () => void;
  category?: ChoreCategory;
}

type CategoryForm = { name: string };

export const AddChoreCategoryDialog = ({
  onAdded,
  category,
}: AddChoreCategoryDialogProps) => {
  const [open, setOpen] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryForm>({ defaultValues: { name: category?.name ?? "" } });

  const onSubmit = async (values: CategoryForm) => {
    const result = await (
      category
        ? updateChoreCategory(category.id, values.name.trim())
        : createChoreCategory(values.name.trim())
    ).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({
        title: category
          ? "Couldn't update category. Please try again later."
          : "Couldn't add category. Please try again later.",
        type: "error",
      });
      return;
    }

    reset();
    setOpen(false);
    toaster.create({
      title: category
        ? "Category updated successfully."
        : "Category added successfully.",
      type: "success",
    });
    onAdded();
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isSubmitting) return;
        reset();
        setOpen(open);
      }}
      closeOnEscape={!isSubmitting}
      closeOnInteractOutside={!isSubmitting}
      placement="center"
    >
      <Dialog.Trigger asChild>
        {category ? (
          <IconButton
            type="button"
            variant="ghost"
            size="xs"
            aria-label={`Edit ${category.name}`}
            title="Edit category"
            disabled={isSubmitting}
          >
            <LuPencil aria-hidden="true" />
          </IconButton>
        ) : (
          <Button
            type="button"
            size="sm"
            aria-label="Add category"
            title="Add category"
            disabled={isSubmitting}
          >
            <LuPlus aria-hidden="true" />
            Add category
          </Button>
        )}
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form noValidate onSubmit={handleSubmit(onSubmit)}>
              <Dialog.Header>
                <Dialog.Title>
                  {category ? "Edit category" : "Add category"}
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Field.Root invalid={!!errors.name} required>
                  <Field.Label>Name</Field.Label>
                  <Input
                    disabled={isSubmitting}
                    autoComplete="off"
                    data-1p-ignore="true"
                    data-lpignore="true"
                    data-bwignore="true"
                    {...register("name", {
                      validate: (value) => !!value.trim() || "Name is required",
                    })}
                  />
                  <Field.ErrorText>{errors.name?.message}</Field.ErrorText>
                </Field.Root>
              </Dialog.Body>
              <Dialog.Footer>
                <HStack justifyContent="end">
                  <Dialog.ActionTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isSubmitting}
                    >
                      Cancel
                    </Button>
                  </Dialog.ActionTrigger>
                  <Button
                    type="submit"
                    loading={isSubmitting}
                    disabled={isSubmitting}
                  >
                    {category ? "Save changes" : "Add category"}
                  </Button>
                </HStack>
              </Dialog.Footer>
            </form>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={isSubmitting} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
