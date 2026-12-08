import { toaster } from "@/components/ui/toaster-store";
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  HStack,
  Input,
  Popover,
  Portal,
  RadioCard,
  Separator,
  VStack,
} from "@chakra-ui/react";
import { useState } from "react";
import { LuPencil } from "react-icons/lu";
import { Controller, useForm, type SubmitHandler } from "react-hook-form";
import { archiveProduct, createProduct, deleteProduct, updateProduct } from "./server";
import { categoryLabels, type Category, type Product } from "./types";

type ProductForm = {
  name: string;
  category: Category;
  stock: number;
  brand: string | null;
};

type ProductAction = "archive" | "delete";

interface ProductDialogProps {
  product?: Product;
  refreshProducts: () => Promise<void>;
}

export const ProductDialog = ({ product, refreshProducts }: ProductDialogProps) => {
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<ProductAction | null>(null);
  const [confirmingAction, setConfirmingAction] = useState<ProductAction | null>(null);
  const defaultValues = {
    name: product?.name ?? "",
    category: product?.category,
    stock: product?.stock ?? 0,
    brand: product?.brand ?? null,
  };
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductForm>({
    defaultValues,
  });
  const isBusy = isSubmitting || action !== null;

  const onSubmit: SubmitHandler<ProductForm> = async (values) => {
    const productValues = {
      ...values,
      name: values.name.trim(),
      brand: values.brand?.trim() || null,
    };
    const result = await (product
      ? updateProduct(product.id, productValues)
      : createProduct(productValues)).catch(() => "ERROR" as const);

    if (result === "ERROR") {
      toaster.create({
        title: product
          ? "Couldn't update product. Please try again later."
          : "Couldn't add product. Please try again later.",
        type: "error",
      });
      return;
    }

    reset(defaultValues);
    setConfirmingAction(null);
    setOpen(false);
    toaster.create({
      title: product ? "Product updated successfully." : "Product added successfully.",
      type: "success",
    });
    await refreshProducts();
  };

  const onProductAction = async (action: ProductAction, id: string) => {
    setAction(action);
    try {
      const result = await (action === "archive"
        ? archiveProduct(id)
        : deleteProduct(id)).catch(() => "ERROR" as const);

      if (result === "ERROR") {
        toaster.create({
          title: `Couldn't ${action} product. Please try again later.`,
          type: "error",
        });
        return;
      }

      reset(defaultValues);
      setConfirmingAction(null);
      setOpen(false);
      toaster.create({
        title: action === "archive"
          ? "Product archived successfully."
          : "Product deleted successfully.",
        type: "success",
      });
      await refreshProducts();
    } finally {
      setAction(null);
    }
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (isBusy) return;
        setOpen(open);
        setConfirmingAction(null);
        reset(defaultValues);
      }}
      closeOnEscape={!isBusy}
      closeOnInteractOutside={!isBusy}
      placement="center"
      motionPreset="slide-in-bottom"
    >
      <Dialog.Trigger asChild>
        {product ? (
          <Button aria-label={`Edit ${product.name}`} variant="outline" size="sm">
            <LuPencil aria-hidden="true" />
            Edit
          </Button>
        ) : (
          <Button>Add product</Button>
        )}
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <form noValidate onSubmit={handleSubmit(onSubmit)}>
              <Dialog.Header>
                <Dialog.Title>{product ? "Edit product" : "Add product"}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <VStack gap="4">
                  <Field.Root invalid={!!errors.name} required>
                    <Field.Label>Name</Field.Label>
                    <Input
                      disabled={isBusy}
                      {...register("name", {
                        validate: (value) => !!value.trim() || "Name is required",
                      })}
                    />
                    <Field.ErrorText>
                      <Field.ErrorIcon />
                      {errors.name?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Brand</Field.Label>
                    <Input disabled={isBusy} {...register("brand")} />
                  </Field.Root>
                  <Field.Root invalid={!!errors.category} required>
                    <Field.Label>Category</Field.Label>
                    <Controller
                      name="category"
                      control={control}
                      rules={{
                        validate: (value) =>
                          (typeof value === "string" &&
                            Object.hasOwn(categoryLabels, value)) ||
                          "Category is required",
                      }}
                      render={({ field }) => (
                        <RadioCard.Root
                          name={field.name}
                          value={field.value ?? null}
                          onValueChange={({ value }) => field.onChange(value)}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          tabIndex={-1}
                          aria-label="Category"
                          width="full"
                          display="grid"
                          gridTemplateColumns={{ base: "repeat(2, 1fr)", sm: "repeat(3, 1fr)" }}
                          gap="2"
                          disabled={isBusy}
                          size="sm"
                        >
                          {Object.entries(categoryLabels).map(([value, label]) => (
                            <RadioCard.Item key={value} value={value}>
                              <RadioCard.ItemHiddenInput />
                              <RadioCard.ItemControl>
                                <RadioCard.ItemText>{label}</RadioCard.ItemText>
                                <RadioCard.ItemIndicator />
                              </RadioCard.ItemControl>
                            </RadioCard.Item>
                          ))}
                        </RadioCard.Root>
                      )}
                    />
                    <Field.ErrorText>
                      <Field.ErrorIcon />
                      {errors.category?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  <Field.Root invalid={!!errors.stock} required>
                    <Field.Label>Stock</Field.Label>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      disabled={isBusy}
                      {...register("stock", {
                        valueAsNumber: true,
                        validate: (value) =>
                          (Number.isInteger(value) && value >= 0) ||
                          "Stock must be a non-negative whole number",
                      })}
                    />
                    <Field.ErrorText>
                      <Field.ErrorIcon />
                      {errors.stock?.message}
                    </Field.ErrorText>
                  </Field.Root>
                </VStack>
              </Dialog.Body>
              <Dialog.Footer flexDirection="column" alignItems="stretch">
                <HStack justifyContent="end">
                  <Dialog.ActionTrigger asChild>
                    <Button type="button" variant="outline" disabled={isBusy}>
                      Cancel
                    </Button>
                  </Dialog.ActionTrigger>
                  <Button type="submit" loading={isSubmitting} disabled={isBusy}>
                    {product ? "Save changes" : "Add product"}
                  </Button>
                </HStack>
                {product && (
                  <>
                  <Separator marginY="6" />
                  <HStack w="full" wrap="wrap">
                    {(["archive", "delete"] as const).map((productAction) => (
                      <Popover.Root
                        key={productAction}
                        open={confirmingAction === productAction}
                        onOpenChange={({ open }) => {
                          if (isBusy) return;
                          setConfirmingAction(open ? productAction : null);
                        }}
                        positioning={{
                          placement: "top-end",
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
                            type="button"
                            variant={productAction === "archive" ? "outline" : "solid"}
                            colorPalette={productAction === "delete" ? "red" : undefined}
                            loading={action === productAction}
                            disabled={isBusy}
                          >
                            {productAction === "archive" ? "Archive product" : "Delete product"}
                          </Button>
                        </Popover.Trigger>
                        <Popover.Positioner>
                          <Popover.Content>
                            <Popover.Arrow />
                            <Popover.Body>
                              <Popover.Title fontWeight="bold">
                                {productAction === "archive" ? "Archive product?" : "Delete product?"}
                              </Popover.Title>
                              <Popover.Description>
                                {productAction === "archive"
                                  ? `Archive ${product.name}? It will be hidden from your product list.`
                                  : `Permanently delete ${product.name}?`}
                              </Popover.Description>
                              <HStack justifyContent="end" marginTop="4">
                                <Popover.CloseTrigger asChild>
                                  <Button type="button" variant="outline" size="xs" disabled={isBusy}>
                                    Cancel
                                  </Button>
                                </Popover.CloseTrigger>
                                <Button
                                  type="button"
                                  size="xs"
                                  colorPalette={productAction === "delete" ? "red" : undefined}
                                  loading={action === productAction}
                                  disabled={isBusy}
                                  onClick={() => onProductAction(productAction, product.id)}
                                >
                                  {productAction === "archive" ? "Archive" : "Delete"}
                                </Button>
                              </HStack>
                            </Popover.Body>
                          </Popover.Content>
                        </Popover.Positioner>
                      </Popover.Root>
                    ))}
                  </HStack>
                  </>
                )}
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
