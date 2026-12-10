import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import { Box, Heading, HStack, Stack, Text } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { getChoreCategories } from "./server";
import type { ChoreCategory } from "./types";
import { AddChoreCategoryDialog } from "./AddChoreCategoryDialog";
import { DeleteChoreCategoryPopover } from "./DeleteChoreCategoryPopover";
import { getCategoryColors } from "./categoryColor";

interface ChoreCategoriesPanelProps {
  onCategoriesChanged: () => void;
  onCategoriesLoaded: (categories: ChoreCategory[]) => void;
}

export const ChoreCategoriesPanel = ({
  onCategoriesChanged,
  onCategoriesLoaded,
}: ChoreCategoriesPanelProps) => {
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

  return (
    <Stack as="section" aria-labelledby="chore-categories-heading" gap="4">
      <HStack justifyContent="space-between" gap="3">
        <Heading as="h2" size="md" id="chore-categories-heading">
          Categories
        </Heading>
        <AddChoreCategoryDialog onAdded={onCategorySaved} />
      </HStack>
      {categories === null ? (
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
              gap="2"
            >
              <Box
                width="2"
                height="2"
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
      )}
    </Stack>
  );
};
