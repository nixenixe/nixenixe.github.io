import {
  Button,
  CloseButton,
  Dialog,
  HStack,
  IconButton,
  Popover,
  Portal,
  Table,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import { LuHistory, LuTrash2 } from "react-icons/lu";
import type { ProductWithUsage } from "./types";
import { deleteProductUsage } from "./server";
import { toaster } from "@/components/ui/toaster";

interface ProductUsageDialogProps {
  product: ProductWithUsage;
  refreshProducts: () => Promise<void>;
}

function formatUsageDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const ProductUsageDialog = ({ product, refreshProducts }: ProductUsageDialogProps) => {
  const [deletingUsageId, setDeletingUsageId] = useState<string | null>(null);
  const [confirmingUsageId, setConfirmingUsageId] = useState<string | null>(null);

  const onDeleteUsage = async (usageId: string) => {
    setDeletingUsageId(usageId);
    try {
      const result = await deleteProductUsage(usageId);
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
      closeOnEscape={deletingUsageId === null}
      closeOnInteractOutside={deletingUsageId === null}
      onOpenChange={({ open }) => {
        if (!open) setConfirmingUsageId(null);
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
                        <Table.ColumnHeader textAlign="end">Actions</Table.ColumnHeader>
                      </Table.Row>
                    </Table.Header>
                    <Table.Body>
                      {product.product_usage.map((usage) => (
                        <Table.Row key={usage.id}>
                          <Table.Cell>
                            <time dateTime={usage.opened_at} title={usage.opened_at}>
                              {formatUsageDate(usage.opened_at)}
                            </time>
                          </Table.Cell>
                          <Table.Cell>
                            {usage.finished_at === null ? (
                              "Not finished"
                            ) : (
                              <time dateTime={usage.finished_at} title={usage.finished_at}>
                                {formatUsageDate(usage.finished_at)}
                              </time>
                            )}
                          </Table.Cell>
                          <Table.Cell textAlign="end">
                            <Popover.Root
                              open={confirmingUsageId === usage.id}
                              onOpenChange={({ open }) => {
                                if (deletingUsageId !== null) return;
                                setConfirmingUsageId(open ? usage.id : null);
                              }}
                              positioning={{
                                placement: "bottom-end",
                                strategy: "fixed",
                                hideWhenDetached: true,
                              }}
                              closeOnEscape={deletingUsageId === null}
                              closeOnInteractOutside={deletingUsageId === null}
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
                                  disabled={deletingUsageId !== null}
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
                                          disabled={deletingUsageId !== null}
                                        >
                                          Cancel
                                        </Button>
                                      </Popover.CloseTrigger>
                                      <Button
                                        colorPalette="red"
                                        size="xs"
                                        loading={deletingUsageId === usage.id}
                                        disabled={deletingUsageId !== null}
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
                <Button disabled={deletingUsageId !== null}>Close</Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={deletingUsageId !== null} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
