import { Button, CloseButton, Dialog, HStack, Portal, Spinner, Table, Text } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { LuArchive, LuArchiveRestore } from "react-icons/lu";
import { Message } from "@/components/Message";
import { toaster } from "@/components/ui/toaster";
import type { FetchResultWithData } from "@/types";
import { getArchivedProducts, unarchiveProduct } from "./server";
import { categoryLabels, type ProductWithUsage } from "./types";

interface ArchivedProductsDialogProps {
  refreshProducts: () => Promise<void>;
}

export const ArchivedProductsDialog = ({ refreshProducts }: ArchivedProductsDialogProps) => {
  const [open, setOpen] = useState(false);
  const [products, setProducts] = useState<FetchResultWithData<ProductWithUsage[]> | null>(null);
  const [restoringProductId, setRestoringProductId] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getArchivedProducts().then((result) => {
      if (!cancelled) setProducts(result);
    });
    return () => {
      cancelled = true;
    };
  }, [open, reloadCount]);

  const onUnarchive = async (productId: string) => {
    setRestoringProductId(productId);
    try {
      const result = await unarchiveProduct(productId);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't unarchive product. Please try again later.",
          type: "error",
        });
        return;
      }

      setProducts((current) =>
        Array.isArray(current) ? current.filter((product) => product.id !== productId) : current,
      );
      toaster.create({
        title: "Product unarchived successfully.",
        type: "success",
      });
      await refreshProducts();
    } finally {
      setRestoringProductId(null);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (restoringProductId !== null) return;
        setOpen(open);
        if (open) setProducts(null);
      }}
      closeOnEscape={restoringProductId === null}
      closeOnInteractOutside={restoringProductId === null}
      placement="center"
      motionPreset="slide-in-bottom"
      size="lg"
    >
      <Dialog.Trigger asChild>
        <Button variant="outline" aria-label="View archived products">
          <LuArchive aria-hidden="true" />
          Archived
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Archived products</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              {products === null ? (
                <HStack justifyContent="center" padding="6" role="status" aria-label="Loading archived products">
                  <Spinner />
                </HStack>
              ) : products === "ERROR" ? (
                <>
                  <Message type="error">Couldn't load archived products.</Message>
                  <Button
                    marginTop="4"
                    variant="outline"
                    onClick={() => {
                      setProducts(null);
                      setReloadCount((count) => count + 1);
                    }}
                  >
                    Retry
                  </Button>
                </>
              ) : products.length === 0 ? (
                <Text>No archived products.</Text>
              ) : (
                <Table.ScrollArea maxH="60vh">
                  <Table.Root>
                    <Table.Header>
                      <Table.Row>
                        <Table.ColumnHeader>Name</Table.ColumnHeader>
                        <Table.ColumnHeader>Category</Table.ColumnHeader>
                        <Table.ColumnHeader textAlign="end">Stock</Table.ColumnHeader>
                        <Table.ColumnHeader textAlign="end">Actions</Table.ColumnHeader>
                      </Table.Row>
                    </Table.Header>
                    <Table.Body>
                      {products.map((product) => (
                        <Table.Row key={product.id}>
                          <Table.Cell>{product.name}</Table.Cell>
                          <Table.Cell>{categoryLabels[product.category]}</Table.Cell>
                          <Table.Cell textAlign="end">{product.stock}</Table.Cell>
                          <Table.Cell textAlign="end">
                            <Button
                              aria-label={`Unarchive ${product.name}`}
                              variant="outline"
                              size="sm"
                              loading={restoringProductId === product.id}
                              disabled={restoringProductId !== null}
                              onClick={() => onUnarchive(product.id)}
                            >
                              <LuArchiveRestore aria-hidden="true" />
                              Unarchive
                            </Button>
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
                <Button disabled={restoringProductId !== null}>Close</Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" disabled={restoringProductId !== null} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
