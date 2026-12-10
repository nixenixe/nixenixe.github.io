import { Message } from "@/components/Message";
import { toaster } from "@/components/ui/toaster-store";
import type { FetchResultWithData } from "@/types";
import { Box, Button, CloseButton, Dialog, Field, Heading, HStack, IconButton, Input, Popover, Portal, Spinner, Text, VStack } from "@chakra-ui/react";
import moment from "moment";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { LuTreePalm } from "react-icons/lu";
import { deleteChoreVacation, getChoreVacation, getChoreVacationHistory, saveChoreVacation } from "./server";
import type { ChoreVacation } from "./types";

type VacationDates = { startDate: string; endDate: string };
const emptyDates: VacationDates = { startDate: "", endDate: "" };

function renderVacationRange({ start_date, end_date }: ChoreVacation) {
  return (
    <>
      <time dateTime={start_date}>{moment(start_date, "YYYY-MM-DD").format("D MMM YYYY")}</time>
      {" to "}
      <time dateTime={end_date}>{moment(end_date, "YYYY-MM-DD").format("D MMM YYYY")}</time>
    </>
  );
}

export const ChoreVacationDialog = ({ onSaved }: { onSaved: () => void }) => {
  const [open, setOpen] = useState(false);
  const [vacation, setVacation] = useState<FetchResultWithData<ChoreVacation | null>>();
  const [attempt, setAttempt] = useState(0);
  const [history, setHistory] = useState<FetchResultWithData<ChoreVacation[]> | null>(null);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const {
    register, handleSubmit, reset, getValues,
    formState: { errors, isSubmitting },
  } = useForm<VacationDates>({ defaultValues: emptyDates });
  const isReady = vacation !== undefined && vacation !== "ERROR";
  const isBusy = isSubmitting || isDeleting;
  const canSave = isReady && !isBusy && !deleteOpen;

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getChoreVacation().catch(() => "ERROR" as const).then((result) => {
      if (!active) return;
      if (result !== "ERROR") {
        reset(result ? { startDate: result.start_date, endDate: result.end_date } : emptyDates);
      }
      setVacation(result);
    });
    return () => { active = false; };
  }, [open, attempt, reset]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void getChoreVacationHistory().catch(() => "ERROR" as const).then((result) => {
      if (active) setHistory(result);
    });
    return () => { active = false; };
  }, [open, historyAttempt]);

  const onSubmit = async ({ startDate, endDate }: VacationDates) => {
    const result = await saveChoreVacation(startDate, endDate).catch(() => "ERROR" as const);
    if (result === "ERROR") {
      toaster.create({ title: "Couldn't save vacation. Please try again.", type: "error" });
      return;
    }
    setOpen(false);
    toaster.create({ title: "Vacation saved.", type: "success" });
    onSaved();
  };

  const onDelete = async (id: string) => {
    setIsDeleting(true);
    try {
      const result = await deleteChoreVacation(id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete vacation. Please try again.", type: "error" });
        return;
      }
      setDeleteOpen(false);
      setOpen(false);
      toaster.create({ title: "Vacation deleted.", type: "success" });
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
        setDeleteOpen(false);
        if (open) {
          setVacation(undefined);
          setHistory(null);
        }
        setOpen(open);
      }}
      closeOnEscape={!isBusy}
      closeOnInteractOutside={!isBusy}
      placement="center"
    >
      <Dialog.Trigger asChild>
        <IconButton
          type="button" variant="ghost" size="xs" boxSize="8" minW="8" padding="0"
          aria-label="Vacation mode" title="Vacation mode"
        >
          <LuTreePalm aria-hidden="true" />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form noValidate onSubmit={canSave ? handleSubmit(onSubmit) : (event) => event.preventDefault()}>
              <Dialog.Header>
                <Dialog.Title>Vacation mode</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <VStack align="stretch" gap="4">
                  <Dialog.Description>
                    Fixed chores will be marked as on vacation from the start date through the end date.
                  </Dialog.Description>
                  {vacation === undefined && <Spinner size="sm" role="status" aria-label="Loading vacation" />}
                  {vacation === "ERROR" && (
                    <Message type="error" onRetry={() => {
                      setVacation(undefined);
                      setAttempt((previous) => previous + 1);
                    }}>
                      Couldn't load vacation. Please try again.
                    </Message>
                  )}
                  {isReady && (
                    <>
                      {vacation ? (
                        <HStack justify="space-between" align="start" wrap="wrap">
                          <Box>
                            <Heading as="h3" size="sm" marginBottom="1">
                              {moment(vacation.start_date, "YYYY-MM-DD").isAfter(moment(), "day")
                                ? "Upcoming vacation" : "Current vacation"}
                            </Heading>
                            <Text fontSize="sm">{renderVacationRange(vacation)}</Text>
                          </Box>
                          <Popover.Root
                            open={deleteOpen}
                            onOpenChange={({ open }) => {
                              if (!isBusy) setDeleteOpen(open);
                            }}
                            positioning={{ placement: "bottom-end", strategy: "fixed", hideWhenDetached: true }}
                            closeOnEscape={!isDeleting}
                            closeOnInteractOutside={!isDeleting}
                            lazyMount
                            unmountOnExit
                          >
                            <Popover.Trigger asChild>
                              <Button type="button" variant="ghost" colorPalette="red" size="xs" disabled={isBusy}>
                                Delete vacation
                              </Button>
                            </Popover.Trigger>
                            <Popover.Positioner>
                              <Popover.Content>
                                <Popover.Arrow />
                                <Popover.Body>
                                  <Popover.Title fontWeight="bold">Delete vacation?</Popover.Title>
                                  <Popover.Description>
                                    Fixed chores in this date range will no longer be marked as on vacation.
                                  </Popover.Description>
                                  <HStack justify="end" marginTop="4">
                                    <Popover.CloseTrigger asChild>
                                      <Button type="button" variant="outline" size="sm" disabled={isDeleting}>Cancel</Button>
                                    </Popover.CloseTrigger>
                                    <Button
                                      type="button" colorPalette="red" size="sm" loading={isDeleting} disabled={isDeleting}
                                      onClick={() => onDelete(vacation.id)}
                                    >
                                      Delete
                                    </Button>
                                  </HStack>
                                </Popover.Body>
                              </Popover.Content>
                            </Popover.Positioner>
                          </Popover.Root>
                        </HStack>
                      ) : (
                        <Text fontSize="sm" color="fg.muted">No current or upcoming vacation.</Text>
                      )}
                      <Field.Root invalid={!!errors.startDate} required>
                        <Field.Label>Start date</Field.Label>
                        <Input type="date" disabled={isBusy} {...register("startDate", {
                          validate: (date) => moment(date, "YYYY-MM-DD", true).isValid() || "Choose a valid start date.",
                          deps: "endDate",
                        })} />
                        <Field.ErrorText>{errors.startDate?.message}</Field.ErrorText>
                      </Field.Root>
                      <Field.Root invalid={!!errors.endDate} required>
                        <Field.Label>End date</Field.Label>
                        <Input type="date" disabled={isBusy} {...register("endDate", {
                          validate: (date) => {
                            if (!moment(date, "YYYY-MM-DD", true).isValid()) return "Choose a valid end date.";
                            return date >= getValues("startDate") || "End date must be on or after the start date.";
                          },
                        })} />
                        <Field.ErrorText>{errors.endDate?.message}</Field.ErrorText>
                      </Field.Root>
                    </>
                  )}
                  <Box as="section" aria-label="Vacation history" borderTopWidth="1px" paddingTop="4">
                    <Heading as="h3" size="sm" marginBottom="2">Vacation history</Heading>
                    {history === null ? (
                      <Spinner size="sm" role="status" aria-label="Loading vacation history" />
                    ) : history === "ERROR" ? (
                      <Message type="error" onRetry={() => {
                        setHistory(null);
                        setHistoryAttempt((previous) => previous + 1);
                      }}>
                        Couldn't load vacation history. Please try again.
                      </Message>
                    ) : history.length === 0 ? (
                      <Text fontSize="sm" color="fg.muted">No past vacations.</Text>
                    ) : (
                      <VStack as="ul" align="stretch" gap="1" listStyleType="none" fontSize="sm">
                        {history.map((entry) => (
                          <Box as="li" key={entry.id}>{renderVacationRange(entry)}</Box>
                        ))}
                      </VStack>
                    )}
                  </Box>
                </VStack>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.ActionTrigger asChild>
                  <Button type="button" variant="outline" disabled={isBusy}>Cancel</Button>
                </Dialog.ActionTrigger>
                <Button type="submit" loading={isSubmitting} disabled={!canSave}>
                  Save vacation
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
