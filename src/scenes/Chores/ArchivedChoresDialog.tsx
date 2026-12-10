import { Message } from "@/components/Message";
import { toaster } from "@/components/ui/toaster-store";
import type { FetchResultWithData } from "@/types";
import { Button, CloseButton, Dialog, HStack, IconButton, Portal, Spinner, Text, VStack } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { LuArchive, LuArchiveRestore } from "react-icons/lu";
import { getChores, setChoreArchived } from "./server";
import { recurrenceLabels, type ChoreWithDetails } from "./types";

export const ArchivedChoresDialog = ({ onUnarchived }: { onUnarchived: () => void }) => {
  const [open, setOpen] = useState(false);
  const [chores, setChores] = useState<FetchResultWithData<ChoreWithDetails[]> | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const isRestoring = restoringId !== null;

  useEffect(() => {
    if (!open) return;
    let active = true;
    const finish = (result: FetchResultWithData<ChoreWithDetails[]>) => {
      if (active) setChores(result);
    };
    getChores(true).then(finish, () => finish("ERROR"));
    return () => { active = false; };
  }, [open, loadAttempt]);

  const unarchive = async (id: string) => {
    setRestoringId(id);
    try {
      const result = await setChoreArchived(id, false).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't unarchive chore. Please try again.", type: "error" });
        return;
      }

      setChores((current) => Array.isArray(current) ? current.filter((chore) => chore.id !== id) : current);
      toaster.create({ title: "Chore unarchived.", type: "success" });
      onUnarchived();
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isRestoring) return;
        if (open) setChores(null);
        setOpen(open);
      }}
      closeOnEscape={!isRestoring}
      closeOnInteractOutside={!isRestoring}
      placement="center"
    >
      <Dialog.Trigger asChild>
        <IconButton type="button" variant="subtle" aria-label="Archived chores" title="Archived chores">
          <LuArchive aria-hidden="true" />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Archived chores</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {chores === null ? (
                <Spinner size="sm" role="status" aria-label="Loading archived chores" />
              ) : chores === "ERROR" ? (
                <Message type="error" onRetry={() => {
                  setChores(null);
                  setLoadAttempt((attempt) => attempt + 1);
                }}>
                  Couldn't load archived chores. Please try again.
                </Message>
              ) : chores.length === 0 ? (
                <Text role="status" color="fg.muted">No archived chores.</Text>
              ) : (
                <VStack as="ul" align="stretch" gap="2" listStyleType="none" maxH="60vh" overflowY="auto">
                  {chores.map((chore) => (
                    <HStack as="li" key={chore.id} justify="space-between" wrap="wrap" borderBottomWidth="1px" padding="2">
                      <VStack align="start" minW="0" gap="0" overflowWrap="anywhere">
                        <Text fontWeight="medium">{chore.name}</Text>
                        <Text fontSize="sm" color="fg.muted">{recurrenceLabels[chore.recurrence_type]}</Text>
                      </VStack>
                      <Button
                        type="button"
                        aria-label={`Unarchive ${chore.name}`}
                        variant="outline"
                        size="sm"
                        disabled={isRestoring}
                        loading={restoringId === chore.id}
                        onClick={() => unarchive(chore.id)}
                      >
                        <LuArchiveRestore aria-hidden="true" />
                        Unarchive
                      </Button>
                    </HStack>
                  ))}
                </VStack>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button type="button" variant="outline" disabled={isRestoring}>Close</Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={isRestoring} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
