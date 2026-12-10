import { toaster } from "@/components/ui/toaster-store";
import { Button, HStack, IconButton, Popover, Portal } from "@chakra-ui/react";
import { useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { deleteChore } from "./server";
import type { Chore } from "./types";

interface DeleteChorePopoverProps {
  chore: Chore;
  onDeleted: () => void;
  insideDialog?: boolean;
  disabled?: boolean;
  onDeletingChange?: (isDeleting: boolean) => void;
}

export const DeleteChorePopover = ({
  chore, onDeleted, insideDialog = false, disabled = false, onDeletingChange,
}: DeleteChorePopoverProps) => {
  const [open, setOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const onDelete = async () => {
    setIsDeleting(true);
    onDeletingChange?.(true);
    try {
      const result = await deleteChore(chore.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete chore. Please try again later.", type: "error" });
        return;
      }
      setOpen(false);
      toaster.create({ title: "Chore deleted successfully.", type: "success" });
      onDeleted();
    } finally {
      setIsDeleting(false);
      onDeletingChange?.(false);
    }
  };

  const confirmation = (
    <Popover.Positioner>
      <Popover.Content>
        <Popover.Arrow />
        <Popover.Body>
          <Popover.Title fontWeight="bold">Delete chore?</Popover.Title>
          <Popover.Description>
            Permanently delete "{chore.name}"? This removes its schedule, occurrences,
            completion history, and linked to-dos. This cannot be undone.
          </Popover.Description>
          <HStack justifyContent="end" marginTop="4">
            <Popover.CloseTrigger asChild>
              <Button type="button" variant="outline" size="sm" disabled={isDeleting}>Cancel</Button>
            </Popover.CloseTrigger>
            <Button type="button" colorPalette="red" size="sm" loading={isDeleting} disabled={disabled || isDeleting} onClick={onDelete}>
              Delete
            </Button>
          </HStack>
        </Popover.Body>
      </Popover.Content>
    </Popover.Positioner>
  );

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open }) => {
        if (!isDeleting) setOpen(open);
      }}
      positioning={{ placement: insideDialog ? "top-start" : "bottom-end", strategy: "fixed", hideWhenDetached: true }}
      closeOnEscape={!isDeleting}
      closeOnInteractOutside={!isDeleting}
      lazyMount
      unmountOnExit
    >
      <Popover.Trigger asChild>
        {insideDialog ? (
          <Button type="button" variant="outline" colorPalette="red" disabled={disabled || isDeleting}>
            Delete chore
          </Button>
        ) : (
          <IconButton
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Delete ${chore.name}`}
            title="Delete chore"
            disabled={disabled || isDeleting}
          >
            <LuTrash2 aria-hidden="true" />
          </IconButton>
        )}
      </Popover.Trigger>
      {insideDialog ? confirmation : <Portal>{confirmation}</Portal>}
    </Popover.Root>
  );
};
