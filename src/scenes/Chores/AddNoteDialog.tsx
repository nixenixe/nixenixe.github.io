import { toaster } from "@/components/ui/toaster-store";
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  HStack,
  IconButton,
  Popover,
  Portal,
  Textarea,
} from "@chakra-ui/react";
import { useState } from "react";
import moment from "moment";
import { useForm } from "react-hook-form";
import { LuStickyNote, LuTrash2 } from "react-icons/lu";
import { deleteChoreDayNote, saveChoreDayNote } from "./server";

type NoteForm = {
  note: string;
};

interface AddNoteDialogProps {
  onSaved: () => void;
  date: string;
  savedNote?: string;
}

export const AddNoteDialog = ({
  date,
  savedNote,
  onSaved,
}: AddNoteDialogProps) => {
  const isEditing = savedNote !== undefined;
  const title = isEditing ? "Edit note" : "Add note";
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NoteForm>({
    defaultValues: { note: savedNote ?? "" },
  });
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isBusy = isSubmitting || isDeleting;

  const onSubmit = async ({ note }: NoteForm) => {
    const result = await saveChoreDayNote(date, note).catch(
      () => "ERROR" as const,
    );
    if (result === "ERROR") {
      toaster.create({
        title: "Couldn't save the note. Please try again.",
        type: "error",
      });
      return;
    }

    setOpen(false);
    toaster.create({ title: "Note saved.", type: "success" });
    onSaved();
  };

  const onDelete = async () => {
    setIsDeleting(true);
    try {
      const result = await deleteChoreDayNote(date).catch(
        () => "ERROR" as const,
      );
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't delete the note. Please try again.",
          type: "error",
        });
        return;
      }

      setDeleteOpen(false);
      setOpen(false);
      toaster.create({ title: "Note deleted.", type: "success" });
      onSaved();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isBusy) return;
        if (open) reset({ note: savedNote ?? "" });
        else setDeleteOpen(false);
        setOpen(open);
      }}
      closeOnEscape={!isBusy}
      closeOnInteractOutside={!isBusy}
      placement="center"
      scrollBehavior="inside"
    >
      <Dialog.Trigger asChild>
        <IconButton
          aria-label={title}
          type="button"
          variant="ghost"
          size="xs"
          title={title}
          rounded="full"
          boxSize="6"
          minW="6"
          padding="0"
          _icon={{ boxSize: "3" }}
        >
          <LuStickyNote aria-hidden="true" />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form onSubmit={handleSubmit(onSubmit)}>
              <Dialog.Header>
                <Dialog.Title>{title}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Field.Root invalid={!!errors.note} required>
                  <Field.Label>
                    For {moment(date).format("dddd D. MMM, YYYY")}
                  </Field.Label>
                  <Textarea
                    {...register("note", {
                      validate: (value) => !!value.trim() || "Note is required",
                    })}
                    placeholder="Add your note here..."
                    style={{ width: "100%", minHeight: "100px" }}
                  />
                  <Field.ErrorText>{errors.note?.message}</Field.ErrorText>
                </Field.Root>
              </Dialog.Body>
              <Dialog.Footer>
                {isEditing && (
                  <Popover.Root
                    open={deleteOpen}
                    onOpenChange={({ open }) => {
                      if (!isBusy) setDeleteOpen(open);
                    }}
                    positioning={{
                      placement: "top-start",
                      strategy: "fixed",
                      hideWhenDetached: true,
                    }}
                    closeOnEscape={!isBusy}
                    closeOnInteractOutside={!isBusy}
                    lazyMount
                    unmountOnExit
                  >
                    <Popover.Trigger asChild>
                      <IconButton
                        type="button"
                        variant="outline"
                        size="sm"
                        colorPalette="red"
                        marginEnd="auto"
                        aria-label="Delete note"
                        title="Delete note"
                        disabled={isBusy}
                      >
                        <LuTrash2 aria-hidden="true" />
                      </IconButton>
                    </Popover.Trigger>
                    <Popover.Positioner>
                      <Popover.Content>
                        <Popover.Arrow />
                        <Popover.Body>
                          <Popover.Title fontWeight="bold">
                            Delete note?
                          </Popover.Title>
                          <Popover.Description>
                            This removes the note for this date.
                          </Popover.Description>
                          <HStack justifyContent="end" marginTop="4">
                            <Popover.CloseTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                              >
                                Cancel
                              </Button>
                            </Popover.CloseTrigger>
                            <Button
                              type="button"
                              colorPalette="red"
                              size="sm"
                              loading={isDeleting}
                              disabled={isBusy}
                              onClick={onDelete}
                            >
                              Delete
                            </Button>
                          </HStack>
                        </Popover.Body>
                      </Popover.Content>
                    </Popover.Positioner>
                  </Popover.Root>
                )}
                <Dialog.ActionTrigger asChild>
                  <Button type="button" variant="outline" disabled={isBusy}>
                    Cancel
                  </Button>
                </Dialog.ActionTrigger>
                <Button
                  type="submit"
                  loading={isBusy}
                  disabled={isBusy || deleteOpen}
                >
                  {isEditing ? "Save changes" : "Add note"}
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
