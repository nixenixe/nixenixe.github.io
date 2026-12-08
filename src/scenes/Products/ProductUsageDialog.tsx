import {
  Button,
  CloseButton,
  DatePicker,
  Dialog,
  HStack,
  IconButton,
  Popover,
  Portal,
  Table,
  Text,
  parseDate,
  type DateValue,
} from "@chakra-ui/react";
import moment from "moment";
import { useState } from "react";
import { LuHistory, LuTrash2 } from "react-icons/lu";
import type { ProductUsage, ProductWithUsage } from "./types";
import { deleteProductUsage, finishPackage, updateProductUsage } from "./server";
import { toaster } from "@/components/ui/toaster-store";

interface ProductUsageDialogProps {
  product: ProductWithUsage;
  refreshProducts: () => Promise<void>;
}

type UsageDateField = "opened_at" | "finished_at";

function formatUsageDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const ProductUsageDialog = ({ product, refreshProducts }: ProductUsageDialogProps) => {
  const [deletingUsageId, setDeletingUsageId] = useState<string | null>(null);
  const [finishingUsageId, setFinishingUsageId] = useState<string | null>(null);
  const [confirmingUsageId, setConfirmingUsageId] = useState<string | null>(null);
  const [editingUsageId, setEditingUsageId] = useState<string | null>(null);
  const [editingDateField, setEditingDateField] = useState<UsageDateField>("opened_at");
  const [selectedDate, setSelectedDate] = useState<DateValue | null>(null);
  const [updatingUsageId, setUpdatingUsageId] = useState<string | null>(null);
  const isBusy = deletingUsageId !== null || finishingUsageId !== null || updatingUsageId !== null;

  const onUpdateDate = async (usage: ProductUsage, field: UsageDateField, date: DateValue) => {
    const updatedDate = new Date(usage[field] ?? usage.opened_at);
    updatedDate.setFullYear(date.year, date.month - 1, date.day);
    const values = {
      opened_at: usage.opened_at,
      finished_at: usage.finished_at,
      [field]: updatedDate.toISOString(),
    };
    const dateLabel = field === "opened_at" ? "opened" : "finished";
    if (values.finished_at !== null && new Date(values.opened_at) > new Date(values.finished_at)) {
      toaster.create({
        title: "Opened date must not be after the finished date.",
        type: "error",
      });
      return;
    }

    setUpdatingUsageId(usage.id);
    try {
      const result = await updateProductUsage(usage.id, values).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: `Couldn't update ${dateLabel} date. Please try again later.`,
          type: "error",
        });
        return;
      }

      await refreshProducts();
      setEditingUsageId(null);
      toaster.create({
        title: `${field === "opened_at" ? "Opened" : "Finished"} date updated successfully.`,
        type: "success",
      });
    } finally {
      setUpdatingUsageId(null);
    }
  };

  const onFinishUsage = async (usageId: string) => {
    setFinishingUsageId(usageId);
    try {
      const result = await finishPackage(usageId, new Date().toISOString()).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't finish unit. Please try again later.",
          type: "error",
        });
        return;
      }

      toaster.create({
        title: "Unit finished successfully.",
        type: "success",
      });
      await refreshProducts();
    } finally {
      setFinishingUsageId(null);
    }
  };

  const onDeleteUsage = async (usageId: string) => {
    setDeletingUsageId(usageId);
    try {
      const result = await deleteProductUsage(usageId).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't delete product usage. Please try again later.",
          type: "error",
        });
        return;
      }

      toaster.create({
        title: "Product usage deleted successfully.",
        type: "success",
      });
      setConfirmingUsageId(null);
      await refreshProducts();
    } finally {
      setDeletingUsageId(null);
    }
  };

  return (
    <Dialog.Root
      placement="center"
      motionPreset="slide-in-bottom"
      size="xl"
      closeOnEscape={!isBusy}
      closeOnInteractOutside={!isBusy}
      onOpenChange={({ open }) => {
        if (!open) {
          setConfirmingUsageId(null);
          setEditingUsageId(null);
        }
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          aria-label={`View usage history for ${product.name}`}
          title="Usage history"
          variant="outline"
          size="sm"
        >
          <LuHistory aria-hidden="true" />
          History
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>{product.name} usage history</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {product.product_usage.length === 0 ? (
                <Text>No units opened yet.</Text>
              ) : (
                <Table.ScrollArea maxH="60vh">
                  <Table.Root>
                    <Table.Header>
                      <Table.Row>
                        <Table.ColumnHeader>Opened at</Table.ColumnHeader>
                        <Table.ColumnHeader>Finished at</Table.ColumnHeader>
                        <Table.ColumnHeader textAlign="end"></Table.ColumnHeader>
                      </Table.Row>
                    </Table.Header>
                    <Table.Body>
                      {[...product.product_usage]
                        .sort((a, b) => new Date(a.opened_at).getTime() - new Date(b.opened_at).getTime())
                        .map((usage) => (
                        <Table.Row key={usage.id}>
                          {(["opened_at", "finished_at"] as const).map((field) => {
                            const value = usage[field];
                            const dateLabel = field === "opened_at" ? "opened" : "finished";
                            if (value === null) {
                              return (
                                <Table.Cell key={field}>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    aria-label={`Finish unit opened at ${formatUsageDate(usage.opened_at)}`}
                                    loading={finishingUsageId === usage.id}
                                    disabled={isBusy}
                                    onClick={() => onFinishUsage(usage.id)}
                                  >
                                    Finish unit
                                  </Button>
                                </Table.Cell>
                              );
                            }
                            return (
                          <Table.Cell key={field}>
                            <Popover.Root
                              open={editingUsageId === usage.id && editingDateField === field}
                              onOpenChange={({ open }) => {
                                if (isBusy) return;
                                setEditingUsageId(open ? usage.id : null);
                                setEditingDateField(field);
                                setSelectedDate(open
                                  ? parseDate(moment(value).format("YYYY-MM-DD"))
                                  : null);
                              }}
                              positioning={{
                                placement: "bottom-start",
                                strategy: "fixed",
                                hideWhenDetached: true,
                              }}
                              closeOnEscape={!isBusy}
                              closeOnInteractOutside={!isBusy}
                              lazyMount
                              unmountOnExit
                            >
                              <Popover.Trigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Edit ${dateLabel} date ${formatUsageDate(value)}`}
                                  loading={updatingUsageId === usage.id && editingDateField === field}
                                  disabled={isBusy}
                                >
                                  <time dateTime={value} title={value}>
                                    {formatUsageDate(value)}
                                  </time>
                                </Button>
                              </Popover.Trigger>
                              <Popover.Positioner>
                                <Popover.Content width="auto">
                                  <Popover.Arrow />
                                  <Popover.Body>
                                    <Popover.Title fontWeight="bold" marginBottom="2">
                                      Edit {dateLabel} date
                                    </Popover.Title>
                                    <DatePicker.Root
                                      inline
                                      startOfWeek={1}
                                      value={selectedDate ? [selectedDate] : []}
                                      min={field === "finished_at"
                                        ? parseDate(moment(usage.opened_at).format("YYYY-MM-DD"))
                                        : undefined}
                                      max={field !== "opened_at" || usage.finished_at === null
                                        ? undefined
                                        : parseDate(moment(usage.finished_at).format("YYYY-MM-DD"))}
                                      disabled={isBusy}
                                      onValueChange={({ value }) => {
                                        if (!isBusy) setSelectedDate(value[0] ?? null);
                                      }}
                                    >
                                      <DatePicker.Content aria-label={`Select ${dateLabel} date`}>
                                        <DatePicker.View view="day">
                                          <DatePicker.Header />
                                          <DatePicker.DayTable />
                                        </DatePicker.View>
                                        <DatePicker.View view="month">
                                          <DatePicker.Header />
                                          <DatePicker.MonthTable />
                                        </DatePicker.View>
                                        <DatePicker.View view="year">
                                          <DatePicker.Header />
                                          <DatePicker.YearTable />
                                        </DatePicker.View>
                                      </DatePicker.Content>
                                    </DatePicker.Root>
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
                                        size="sm"
                                        loading={updatingUsageId === usage.id}
                                        disabled={isBusy || selectedDate === null}
                                        onClick={() => {
                                          if (selectedDate) {
                                            void onUpdateDate(usage, field, selectedDate);
                                          }
                                        }}
                                      >
                                        Confirm
                                      </Button>
                                    </HStack>
                                  </Popover.Body>
                                </Popover.Content>
                              </Popover.Positioner>
                            </Popover.Root>
                          </Table.Cell>
                            );
                          })}
                          <Table.Cell textAlign="end">
                            <Popover.Root
                              open={confirmingUsageId === usage.id}
                              onOpenChange={({ open }) => {
                                if (isBusy) return;
                                setConfirmingUsageId(open ? usage.id : null);
                              }}
                              positioning={{
                                placement: "bottom-end",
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
                                  aria-label={`Delete usage opened at ${formatUsageDate(usage.opened_at)}`}
                                  title="Delete usage"
                                  variant="ghost"
                                  colorPalette="red"
                                  size="sm"
                                  loading={deletingUsageId === usage.id}
                                  disabled={isBusy}
                                >
                                  <LuTrash2 aria-hidden="true" />
                                </IconButton>
                              </Popover.Trigger>
                              <Popover.Positioner>
                                <Popover.Content textAlign="start">
                                  <Popover.Arrow />
                                  <Popover.Body>
                                    <Popover.Title fontWeight="bold">
                                      Delete usage?
                                    </Popover.Title>
                                    <HStack justifyContent="end" marginTop="4">
                                      <Popover.CloseTrigger asChild>
                                        <Button
                                          variant="outline"
                                          size="xs"
                                          disabled={isBusy}
                                        >
                                          Cancel
                                        </Button>
                                      </Popover.CloseTrigger>
                                      <Button
                                        colorPalette="red"
                                        size="xs"
                                        loading={deletingUsageId === usage.id}
                                        disabled={isBusy}
                                        onClick={() => onDeleteUsage(usage.id)}
                                      >
                                        Delete
                                      </Button>
                                    </HStack>
                                  </Popover.Body>
                                </Popover.Content>
                              </Popover.Positioner>
                            </Popover.Root>
                          </Table.Cell>
                        </Table.Row>
                      ))}
                    </Table.Body>
                  </Table.Root>
                </Table.ScrollArea>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button disabled={isBusy}>Close</Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={isBusy} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
