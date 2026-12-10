import { toaster } from "@/components/ui/toaster-store";
import { Button, HStack, IconButton, Popover, Portal } from "@chakra-ui/react";
import { useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { deleteChoreCategory } from "./server";
import type { ChoreCategory } from "./types";

interface DeleteChoreCategoryPopoverProps {
  category: ChoreCategory;
  onDeleted: () => void;
}

export const DeleteChoreCategoryPopover = ({ category, onDeleted }: DeleteChoreCategoryPopoverProps) => {
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const onDelete = async () => {
    setIsDeleting(true);
    try {
      const result = await deleteChoreCategory(category.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete category. Please try again later.", type: "error" });
        return;
      }
      setOpen(false);
      toaster.create({ title: "Category deleted successfully.", type: "success" });
      onDeleted();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open }) => {
        if (!isDeleting) setOpen(open);
      }}
      positioning={{ placement: "bottom-end", strategy: "fixed", hideWhenDetached: true }}
      closeOnEscape={!isDeleting}
      closeOnInteractOutside={!isDeleting}
      lazyMount
      unmountOnExit
    >
      <Popover.Trigger asChild>
        <IconButton
          type="button"
          variant="ghost"
          size="xs"
          aria-label={`Delete ${category.name}`}
          title="Delete category"
          disabled={isDeleting}
        >
          <LuTrash2 aria-hidden="true" />
        </IconButton>
      </Popover.Trigger>
      <Portal>
        <Popover.Positioner>
          <Popover.Content>
            <Popover.Arrow />
            <Popover.Body>
              <Popover.Title fontWeight="bold">Delete category?</Popover.Title>
              <Popover.Description>
                Delete "{category.name}"? Its chores will become uncategorized. This cannot be undone.
              </Popover.Description>
              <HStack justifyContent="end" marginTop="4">
                <Popover.CloseTrigger asChild>
                  <Button type="button" variant="outline" size="sm" disabled={isDeleting}>Cancel</Button>
                </Popover.CloseTrigger>
                <Button type="button" colorPalette="red" size="sm" loading={isDeleting} disabled={isDeleting} onClick={onDelete}>
                  Delete
                </Button>
              </HStack>
            </Popover.Body>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
};
