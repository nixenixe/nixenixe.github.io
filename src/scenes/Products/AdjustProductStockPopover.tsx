import { Button, HStack, IconButton, Popover, Portal, Text } from "@chakra-ui/react";
import { useState } from "react";
import { LuMinus, LuPackage, LuPlus } from "react-icons/lu";
import { toaster } from "@/components/ui/toaster-store";
import { adjustProductStock } from "./server";
import type { Product } from "./types";

interface AdjustProductStockPopoverProps {
  product: Product;
  refreshProducts: () => Promise<void>;
}

export const AdjustProductStockPopover = ({
  product,
  refreshProducts,
}: AdjustProductStockPopoverProps) => {
  const [open, setOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState(product.stock);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onAdjustStock = async () => {
    setIsSubmitting(true);
    try {
      const result = await adjustProductStock(product.id, selectedStock - product.stock)
        .catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't adjust stock. Please try again later.",
          type: "error",
        });
        return;
      }

      setOpen(false);
      toaster.create({
        title: "Stock adjusted successfully.",
        type: "success",
      });
      await refreshProducts();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isSubmitting) return;
        setOpen(open);
        setSelectedStock(product.stock);
      }}
      positioning={{ placement: "bottom-end" }}
      closeOnEscape={!isSubmitting}
      closeOnInteractOutside={!isSubmitting}
      lazyMount
      unmountOnExit
    >
      <Popover.Trigger asChild>
        <Button
          aria-label={`Adjust stock for ${product.name}`}
          title="Adjust stock"
          variant="outline"
          size="sm"
          disabled={isSubmitting}
          loading={isSubmitting}
        >
          <LuPackage aria-hidden="true" />
          Adjust stock
        </Button>
      </Popover.Trigger>
      <Portal>
        <Popover.Positioner>
          <Popover.Content>
            <Popover.Arrow />
            <Popover.Body>
              <Popover.Title fontWeight="bold">Adjust stock</Popover.Title>
              <Popover.Description>Current stock: {product.stock}</Popover.Description>
              <Text fontSize="sm" marginTop="4">Stock</Text>
              <HStack justifyContent="center" marginTop="2">
                <IconButton
                  aria-label="Decrease stock"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting || selectedStock === 0}
                  onClick={() => setSelectedStock((current) => Math.max(0, current - 1))}
                >
                  <LuMinus aria-hidden="true" />
                </IconButton>
                <Text minW="8" textAlign="center" aria-live="polite" aria-atomic="true">
                  {selectedStock}
                </Text>
                <IconButton
                  aria-label="Increase stock"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => setSelectedStock((current) => current + 1)}
                >
                  <LuPlus aria-hidden="true" />
                </IconButton>
              </HStack>
              <HStack justifyContent="end" marginTop="4">
                <Popover.CloseTrigger asChild>
                  <Button variant="outline" size="xs" disabled={isSubmitting}>
                    Cancel
                  </Button>
                </Popover.CloseTrigger>
                <Button
                  size="xs"
                  disabled={isSubmitting || selectedStock === product.stock}
                  loading={isSubmitting}
                  onClick={onAdjustStock}
                >
                  Save stock
                </Button>
              </HStack>
            </Popover.Body>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
};
