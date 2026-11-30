import { toaster } from "@/components/ui/toaster";
import { UserContext } from "@/types";
import { Box, Button, Heading, HStack, IconButton, Popover, Portal, Spinner, Text, VStack } from "@chakra-ui/react";
import { useContext, useEffect, useState } from "react";
import { LuRefreshCw, LuShoppingBasket, LuTrash2, LuUpload } from "react-icons/lu";
import { deleteShoppingListItem, exportShoppingListToTodoist, getShoppingList, syncShoppingList } from "./server";
import type { ShoppingListWithItems } from "./types";
import { WeeklyEssentialsDialog } from "./WeeklyEssentialsDialog";

interface ShoppingListPanelProps {
  weekStart: string;
  refreshKey: number;
}

export const ShoppingListPanel = ({ weekStart, refreshKey }: ShoppingListPanelProps) => {
  const userContext = useContext(UserContext);
  const user = userContext?.user;
  const allowedUserId = import.meta.env.VITE_TODOIST_ALLOWED_USER_ID;
  const canExport = !!allowedUserId && !!user && user !== "ERROR" && user.id === allowedUserId;
  const [list, setList] = useState<ShoppingListWithItems | null>(null);
  const [loading, setLoading] = useState(true);
  const [settledRefreshKey, setSettledRefreshKey] = useState<number | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    getShoppingList(weekStart).then(
      (list) => {
        if (!active) return;
        if (list === "ERROR") {
          setLoadError(true);
        } else {
          setList(list);
          setLoadError(false);
        }
        setLoading(false);
        setSettledRefreshKey(refreshKey);
      },
      () => {
        if (!active) return;
        setLoadError(true);
        setLoading(false);
        setSettledRefreshKey(refreshKey);
      },
    );
    return () => { active = false; };
  }, [weekStart, refreshKey, loadAttempt]);

  const onSync = async () => {
    setSyncing(true);
    try {
      const result = await syncShoppingList(weekStart).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't update shopping list. Please try again later.", type: "error" });
        return;
      }
      const updated = await getShoppingList(weekStart).catch(() => "ERROR" as const);
      if (updated === "ERROR" || updated === null) {
        toaster.create({ title: "Couldn't load the updated shopping list. Please try again.", type: "error" });
        return;
      }
      setList(updated);
      setLoadError(false);
    } finally {
      setSyncing(false);
    }
  };

  const onDelete = async (id: string) => {
    setDeleting(true);
    try {
      const result = await deleteShoppingListItem(id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete shopping item. Please try again later.", type: "error" });
        return;
      }
      setList((list) => list ? {
        ...list,
        shopping_list_items: list.shopping_list_items.filter((item) => item.id !== id),
      } : list);
      setDeletingId(null);
    } finally {
      setDeleting(false);
    }
  };

  const onExport = async () => {
    if (!canExport || !list) {
      toaster.create({ title: "Shopping list export isn't available.", type: "error" });
      return;
    }
    setExporting(true);
    try {
      const result = await exportShoppingListToTodoist(list.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't export shopping list to Todoist. Please try again later.", type: "error" });
        return;
      }
      if (!result.success || result.failed.length > 0) {
        toaster.create({
          title: "Shopping list export to Todoist wasn't fully completed.",
          description: `${result.created} created, ${result.updated} updated, ${result.failed.length} failed. Please try again.`,
          type: "error",
        });
        return;
      }
      toaster.create({
        title: "Shopping list exported to Todoist.",
        description: `${result.created} created, ${result.updated} updated.`,
        type: "success",
      });
    } finally {
      setExporting(false);
    }
  };

  const items = list?.shopping_list_items ?? [];
  const isLoading = loading || settledRefreshKey !== refreshKey;
  const busy = isLoading || loadError || syncing || deleting || exporting;

  return (
    <Box as="aside" aria-label="Weekly shopping list" borderWidth="1px" borderRadius="lg" backgroundColor="bg.panel" padding="5">
      <VStack align="stretch" gap="4">
        <HStack justifyContent="space-between" gap="3" wrap="wrap">
          <HStack gap="2">
            <LuShoppingBasket aria-hidden="true" />
            <Heading as="h2" fontSize="lg">Shopping list</Heading>
          </HStack>
          <HStack gap="2">
            {canExport && !isLoading && !loadError && (
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                aria-label="Export shopping list to Todoist"
                title="Export shopping list to Todoist"
                loading={exporting}
                disabled={busy || !list}
                onClick={onExport}
              >
                <LuUpload aria-hidden="true" />
              </IconButton>
            )}
            {!isLoading && !loadError && (
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                aria-label={list ? "Update from meal plan" : "Generate shopping list"}
                title={list ? "Update from meal plan" : "Generate shopping list"}
                loading={syncing}
                disabled={busy}
                onClick={onSync}
              >
                <LuRefreshCw aria-hidden="true" />
              </IconButton>
            )}
            <WeeklyEssentialsDialog />
          </HStack>
        </HStack>
        {isLoading ? (
          <HStack role="status" fontSize="sm" color="fg.muted">
            <Spinner size="sm" aria-hidden="true" />
            <Text>Loading shopping list...</Text>
          </HStack>
        ) : loadError ? (
          <VStack align="start">
            <Text role="alert" color="fg.error" fontSize="sm">Couldn't load shopping list.</Text>
            <Button type="button" variant="outline" size="sm" disabled={syncing || deleting || exporting} onClick={() => {
              setLoading(true);
              setLoadAttempt((attempt) => attempt + 1);
            }}>Retry</Button>
          </VStack>
        ) : (
          <>
            {items.length === 0 ? (
              <Text fontSize="sm" color="fg.muted">
                {list ? "Your shopping list is empty." : "Generate a shopping list from your planned meals."}
              </Text>
            ) : (
              <VStack as="ul" listStyleType="disc" margin="0" padding="0" paddingInlineStart="5" align="stretch" gap="0">
                {items.map((item) => (
                  <Box as="li" key={item.id} paddingBlock="3" borderBottomWidth="1px" borderColor="border.subtle" _last={{ borderBottomWidth: "0" }}>
                    <HStack gap="2">
                      <HStack alignItems="baseline" gap="2" flex="1" minW="0">
                        <Text minW="0" fontWeight="medium" overflowWrap="anywhere">
                          {item.name}
                        </Text>
                        {(item.quantity !== null || item.unit) && (
                          <Text flexShrink="0" whiteSpace="nowrap" fontSize="xs" color="fg.muted">
                            ({item.quantity !== null ? item.quantity : ""}{item.quantity !== null && item.unit ? " " : ""}{item.unit})
                          </Text>
                        )}
                      </HStack>
                    <Popover.Root
                      open={deletingId === item.id}
                      onOpenChange={({ open }) => {
                        if (busy) return;
                        setDeletingId((current) => open ? item.id : current === item.id ? null : current);
                      }}
                      positioning={{ placement: "bottom-end" }}
                      closeOnEscape={!busy}
                      closeOnInteractOutside={!busy}
                      lazyMount
                      unmountOnExit
                    >
                      <Popover.Trigger asChild>
                        <IconButton
                          type="button"
                          aria-label={`Delete ${item.name} from shopping list`}
                          title="Delete shopping item"
                          variant="ghost"
                          colorPalette="red"
                          size="sm"
                          disabled={busy}
                        >
                          <LuTrash2 aria-hidden="true" />
                        </IconButton>
                      </Popover.Trigger>
                      <Portal>
                        <Popover.Positioner>
                          <Popover.Content>
                            <Popover.Arrow />
                            <Popover.Body>
                              <Popover.Title fontWeight="bold">Delete shopping item</Popover.Title>
                              <Popover.Description marginTop="3">
                                Remove "{item.name}" from this shopping list? The ingredient and weekly essentials will not be deleted.
                              </Popover.Description>
                              <HStack justifyContent="end" marginTop="4">
                                <Popover.CloseTrigger asChild>
                                  <Button type="button" variant="outline" size="sm" disabled={busy}>Cancel</Button>
                                </Popover.CloseTrigger>
                                <Button type="button" colorPalette="red" size="sm" loading={deleting} disabled={busy} onClick={() => onDelete(item.id)}>
                                  Delete
                                </Button>
                              </HStack>
                            </Popover.Body>
                          </Popover.Content>
                        </Popover.Positioner>
                      </Portal>
                    </Popover.Root>
                    </HStack>
                  </Box>
                ))}
              </VStack>
            )}
          </>
        )}
      </VStack>
    </Box>
  );
};
