import { Badge, Button, CloseButton, Dialog, HStack, IconButton, Popover, Portal, Spinner, Table, Text, VStack } from "@chakra-ui/react";
import { toaster } from "@/components/ui/toaster-store";
import { useEffect, useState } from "react";
import { deleteWeeklyEssential, getWeeklyEssentials, updateWeeklyEssential } from "./server";
import type { WeeklyEssentialWithIngredient } from "./types";
import { AddEssentialForm } from "./AddEssentialForm";
import { LuArchive, LuArchiveRestore, LuListChecks, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";

export const WeeklyEssentialsDialog = () => {
  const [open, setOpen] = useState(false);
  const [essentials, setEssentials] = useState<WeeklyEssentialWithIngredient[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const editing = essentials?.find((item) => item.id === editingId);
  const actionsDisabled = isSaving || adding || editingId !== null;

  const onArchive = async (item: WeeklyEssentialWithIngredient) => {
    setArchivingId(item.id);
    setIsSaving(true);
    try {
      const result = await updateWeeklyEssential(item.id, { active: !item.active }).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't change essential status. Please try again later.", type: "error" });
        return;
      }
      setEssentials((items) => items ? items.map((item) => item.id === result.id ? result : item) : items);
      toaster.create({ title: item.active ? "Essential archived." : "Essential restored.", type: "success" });
    } finally {
      setArchivingId(null);
      setIsSaving(false);
    }
  };

  const onDelete = async (id: string) => {
    setIsSaving(true);
    try {
      const result = await deleteWeeklyEssential(id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete essential. Please try again later.", type: "error" });
        return;
      }
      setEssentials((items) => items ? items.filter((item) => item.id !== id) : items);
      setDeletingId(null);
      toaster.create({ title: "Essential deleted successfully.", type: "success" });
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    getWeeklyEssentials().then(
      (items) => {
        if (!active) return;
        if (items === "ERROR") setLoadError(true);
        else setEssentials(items);
      },
      () => {
        if (active) setLoadError(true);
      },
    );
    return () => { active = false; };
  }, [open, loadAttempt]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isSaving) return;
        setOpen(open);
        if (open) {
          setEssentials(null);
          setLoadError(false);
          setAdding(false);
          setEditingId(null);
          setDeletingId(null);
        }
      }}
      placement="center"
      size="lg"
      scrollBehavior="inside"
      closeOnEscape={!isSaving}
      closeOnInteractOutside={!isSaving}
    >
      <Dialog.Trigger asChild>
        <IconButton type="button" variant="outline" size="sm" aria-label="Open weekly essentials" title="Weekly essentials">
          <LuListChecks aria-hidden="true" />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <VStack align="start" gap="1">
                <Dialog.Title>Weekly essentials</Dialog.Title>
              </VStack>
            </Dialog.Header>
            <Dialog.Body>
              {!loadError && essentials !== null && (
                <VStack align="stretch" marginBottom="4">
                  {adding || editing ? (
                    <AddEssentialForm
                      key={editing?.id ?? "new"}
                      essential={editing}
                      existingIds={essentials.filter((item) => item.id !== editingId).map((item) => item.ingredient_id)}
                      onAdded={(item) => {
                        setEssentials((items) => items
                          ? editingId
                            ? items.map((existing) => existing.id === item.id ? item : existing)
                            : [...items, item]
                          : [item]);
                        setAdding(false);
                        setEditingId(null);
                      }}
                      onCancel={() => {
                        setAdding(false);
                        setEditingId(null);
                      }}
                      onBusyChange={setIsSaving}
                      onIngredientUpdated={(ingredient) => {
                        setEssentials((items) => items ? items.map((item) =>
                          item.ingredient_id === ingredient.id ? { ...item, ingredients: ingredient } : item,
                        ) : items);
                      }}
                      onIngredientDeleted={(id) => {
                        setEssentials((items) => items ? items.filter((item) => item.ingredient_id !== id) : items);
                        if (editing?.ingredient_id === id) setEditingId(null);
                      }}
                    />
                  ) : (
                    <Button type="button" alignSelf="start" disabled={isSaving} onClick={() => setAdding(true)} >
                      <LuPlus aria-hidden="true" />
                      Add essential
                    </Button>
                  )}
                </VStack>
              )}
              {loadError ? (
                <VStack align="start">
                  <Text role="alert" color="fg.error">Couldn't load weekly essentials.</Text>
                  <Button type="button" variant="outline" onClick={() => {
                    setLoadError(false);
                    setEssentials(null);
                    setLoadAttempt((attempt) => attempt + 1);
                  }}>Retry</Button>
                </VStack>
              ) : essentials === null ? (
                <HStack role="status" fontSize="sm" color="fg.muted">
                  <Spinner size="sm" aria-hidden="true" />
                  <Text>Loading weekly essentials...</Text>
                </HStack>
              ) : essentials.length === 0 ? (
                <Text role="status" color="fg.muted">No weekly essentials yet.</Text>
              ) : (
                <Table.ScrollArea>
                  <Table.Root size="sm">
                    <Table.Header>
                      <Table.Row>
                        <Table.ColumnHeader>Ingredient</Table.ColumnHeader>
                        <Table.ColumnHeader textAlign="end">Quantity</Table.ColumnHeader>
                        <Table.ColumnHeader>Unit</Table.ColumnHeader>
                        <Table.ColumnHeader>Status</Table.ColumnHeader>
                        <Table.ColumnHeader textAlign="end">Actions</Table.ColumnHeader>
                      </Table.Row>
                    </Table.Header>
                    <Table.Body>
                      {essentials.map((item) => (
                        <Table.Row key={item.id}>
                          <Table.Cell>{item.ingredients.name}</Table.Cell>
                          <Table.Cell textAlign="end" fontVariantNumeric="tabular-nums">{item.quantity}</Table.Cell>
                          <Table.Cell>{item.unit ?? "-"}</Table.Cell>
                          <Table.Cell>
                            <Badge colorPalette={item.active ? "green" : "gray"}>
                              {item.active ? "Active" : "Archived"}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell>
                            <HStack justifyContent="end" gap="1">
                              <IconButton
                                type="button"
                                aria-label={`Edit ${item.ingredients.name} essential`}
                                title="Edit essential"
                                variant="ghost"
                                size="sm"
                                disabled={actionsDisabled}
                                onClick={() => setEditingId(item.id)}
                              >
                                <LuPencil aria-hidden="true" />
                              </IconButton>
                              <IconButton
                                type="button"
                                aria-label={`${item.active ? "Archive" : "Restore"} ${item.ingredients.name} essential`}
                                title={item.active ? "Archive essential" : "Restore essential"}
                                loading={archivingId === item.id}
                                variant="ghost"
                                size="sm"
                                disabled={actionsDisabled}
                                onClick={() => onArchive(item)}
                              >
                                {item.active ? <LuArchive aria-hidden="true" /> : <LuArchiveRestore aria-hidden="true" />}
                              </IconButton>
                              <Popover.Root
                                open={deletingId === item.id}
                                onOpenChange={({ open }) => {
                                  if (isSaving) return;
                                  setDeletingId((current) => open ? item.id : current === item.id ? null : current);
                                }}
                                positioning={{ placement: "bottom-end" }}
                                closeOnEscape={!isSaving}
                                closeOnInteractOutside={!isSaving}
                                lazyMount
                                unmountOnExit
                              >
                                <Popover.Trigger asChild>
                                  <IconButton
                                    type="button"
                                    aria-label={`Delete ${item.ingredients.name} essential`}
                                    title="Delete essential"
                                    variant="ghost"
                                    colorPalette="red"
                                    size="sm"
                                    disabled={actionsDisabled}
                                  >
                                    <LuTrash2 aria-hidden="true" />
                                  </IconButton>
                                </Popover.Trigger>
                                <Portal>
                                  <Popover.Positioner>
                                    <Popover.Content>
                                      <Popover.Arrow />
                                      <Popover.Body>
                                        <Popover.Title fontWeight="bold">Delete essential</Popover.Title>
                                        <Popover.Description marginTop="3">
                                          Remove "{item.ingredients.name}" from weekly essentials? The ingredient will not be deleted.
                                        </Popover.Description>
                                        <HStack justifyContent="end" marginTop="4">
                                          <Popover.CloseTrigger asChild>
                                            <Button type="button" variant="outline" size="sm" disabled={isSaving}>Cancel</Button>
                                          </Popover.CloseTrigger>
                                          <Button type="button" colorPalette="red" size="sm" loading={isSaving} disabled={isSaving} onClick={() => onDelete(item.id)}>
                                            Delete
                                          </Button>
                                        </HStack>
                                      </Popover.Body>
                                    </Popover.Content>
                                  </Popover.Positioner>
                                </Portal>
                              </Popover.Root>
                            </HStack>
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
                <Button type="button" variant="outline" disabled={isSaving}>Close</Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild><CloseButton size="sm" disabled={isSaving} /></Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
