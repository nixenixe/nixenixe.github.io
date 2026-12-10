import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  HStack,
  IconButton,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { BiCategoryAlt } from "react-icons/bi";
import { getChoreCategories } from "./server";
import type { ChoreCategory } from "./types";
import { AddChoreCategoryDialog } from "./AddChoreCategoryDialog";
import { DeleteChoreCategoryPopover } from "./DeleteChoreCategoryPopover";
import { getCategoryColors } from "./categoryColor";

interface ChoreCategoriesDialogProps {
  onCategoriesChanged: () => void;
  onCategoriesLoaded: (categories: ChoreCategory[]) => void;
}

export const ChoreCategoriesDialog = ({
  onCategoriesChanged,
  onCategoriesLoaded,
}: ChoreCategoriesDialogProps) => {
  const [categories, setCategories] = useState<FetchResultWithData<
    ChoreCategory[]
  > | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const categoryColors = getCategoryColors(
    categories && categories !== "ERROR" ? categories : [],
  );

  useEffect(() => {
    let active = true;
    getChoreCategories().then(
      (result) => {
        if (!active) return;
        setCategories(result);
        if (result !== "ERROR") onCategoriesLoaded(result);
      },
      () => {
        if (active) setCategories("ERROR");
      },
    );
    return () => {
      active = false;
    };
  }, [loadAttempt, onCategoriesLoaded]);

  const onCategorySaved = () => {
    setCategories(null);
    setLoadAttempt((attempt) => attempt + 1);
    onCategoriesChanged();
  };

  const categoryList =
    categories === null ? (
      <FullPageSpinner />
    ) : categories === "ERROR" ? (
      <Message
        type="error"
        onRetry={() => {
          setCategories(null);
          setLoadAttempt((attempt) => attempt + 1);
        }}
      >
        Couldn't load chore categories. Please try again.
      </Message>
    ) : categories.length === 0 ? (
      <Text role="status" color="fg.muted">
        No categories yet.
      </Text>
    ) : (
      <Stack as="ul" listStyleType="none" margin="0" padding="0" gap="3">
        {categories.map((category) => (
          <HStack
            as="li"
            key={category.id}
            justifyContent="space-between"
            gap="3"
          >
            <Box
              width="4"
              height="4"
              borderRadius="full"
              backgroundColor={
                categoryColors.has(category.id)
                  ? categoryColors.get(category.id)
                  : "gray.300"
              }
            />
            <Text flex="1" minW="0" overflowWrap="anywhere">
              {category.name}
            </Text>
            <HStack gap="1" flexShrink="0">
              <AddChoreCategoryDialog
                category={category}
                onAdded={onCategorySaved}
              />
              <DeleteChoreCategoryPopover
                category={category}
                onDeleted={onCategorySaved}
              />
            </HStack>
          </HStack>
        ))}
      </Stack>
    );

  return (
    <Dialog.Root placement="center" scrollBehavior="inside" lazyMount>
      <Dialog.Trigger asChild>
        <IconButton
          type="button"
          variant="outline"
          aria-label="Manage chore categories"
          title="Manage chore categories"
        >
          <BiCategoryAlt aria-hidden="true" />
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Chore categories</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
                {categoryList}
            </Dialog.Body>
            <Dialog.Footer>
              <AddChoreCategoryDialog onAdded={onCategorySaved} />
              <Dialog.ActionTrigger asChild>
                <Button type="button" variant="outline">
                  Close
                </Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};
