import { toaster } from "@/components/ui/toaster-store";
import { Badge, Box, Button, Collapsible, Heading, HStack, Icon, IconButton, Popover, Portal, Text, VStack } from "@chakra-ui/react";
import { useState } from "react";
import { LuChevronDown, LuCookingPot, LuTrash2, LuUsers, LuUtensils } from "react-icons/lu";
import { RecipeDialog } from "./RecipeDialog";
import { deleteRecipe } from "./server";
import type { RecipeWithIngredients } from "./types";

interface RecipeBoxProps {
  recipe: RecipeWithIngredients;
  refreshRecipes: () => void;
}

export const RecipeBox = ({ recipe, refreshRecipes }: RecipeBoxProps) => {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const onDelete = async () => {
    setIsDeleting(true);
    try {
      const result = await deleteRecipe(recipe.id).catch(() => "ERROR" as const);
      if (result === "ERROR") {
        toaster.create({ title: "Couldn't delete recipe. Please try again later.", type: "error" });
        return;
      }
      setDeleteOpen(false);
      toaster.create({ title: "Recipe deleted successfully.", type: "success" });
      refreshRecipes();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Box
      as="article"
      minW="0"
      backgroundColor="bg.panel"
      borderWidth="1px"
      borderColor="border.muted"
      borderTopWidth="3px"
      borderTopColor="colorPalette.400"
      borderRadius="xl"
      boxShadow="sm"
      overflow="hidden"
    >
      <Box backgroundColor="colorPalette.subtle" padding={{ base: "4", md: "5" }}>
        <HStack justifyContent="space-between" gap="2" marginBottom="3">
          <HStack gap="2" color="colorPalette.fg">
            <Icon as={LuUtensils} boxSize="4" aria-hidden="true" />
            <Text fontSize="xs" fontWeight="semibold" textTransform="uppercase" letterSpacing="wide">
              Recipe
            </Text>
          </HStack>
          <HStack gap="1">
            <RecipeDialog recipe={recipe} refreshRecipes={refreshRecipes} disabled={isDeleting} />
            <Popover.Root
              open={deleteOpen}
              onOpenChange={({ open }) => {
                if (!isDeleting) setDeleteOpen(open);
              }}
              positioning={{ placement: "bottom-end" }}
              closeOnEscape={!isDeleting}
              closeOnInteractOutside={!isDeleting}
              lazyMount
              unmountOnExit
            >
              <Popover.Trigger asChild>
                <IconButton
                  type="button"
                  aria-label={`Delete ${recipe.title}`}
                  title="Delete recipe"
                  variant="ghost"
                  colorPalette="red"
                  size="sm"
                  disabled={isDeleting}
                >
                  <LuTrash2 aria-hidden="true" />
                </IconButton>
              </Popover.Trigger>
              <Portal>
                <Popover.Positioner>
                  <Popover.Content>
                    <Popover.Arrow />
                    <Popover.Body>
                      <Popover.Title fontWeight="bold">Delete recipe</Popover.Title>
                      <Popover.Description marginTop="3">
                        Delete "{recipe.title}"? This cannot be undone.
                      </Popover.Description>
                      <HStack justifyContent="end" marginTop="4">
                        <Popover.CloseTrigger asChild>
                          <Button type="button" variant="outline" size="sm" disabled={isDeleting}>
                            Cancel
                          </Button>
                        </Popover.CloseTrigger>
                        <Button
                          type="button"
                          colorPalette="red"
                          size="sm"
                          loading={isDeleting}
                          disabled={isDeleting}
                          onClick={onDelete}
                        >
                          Delete
                        </Button>
                      </HStack>
                    </Popover.Body>
                  </Popover.Content>
                </Popover.Positioner>
              </Portal>
            </Popover.Root>
          </HStack>
        </HStack>
        <Heading as="h2" fontSize="xl" lineHeight="short" overflowWrap="anywhere">
          {recipe.title}
        </Heading>
        <Badge variant="subtle" marginTop="3" borderRadius="full" paddingInline="3" paddingBlock="1">
          <LuUsers aria-hidden="true" />
          {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
        </Badge>
      </Box>
      <VStack align="stretch" gap="5" padding={{ base: "4", md: "5" }}>
        <Collapsible.Root asChild defaultOpen={false} lazyMount>
        <Box as="section">
          <Collapsible.Trigger asChild>
          <Button type="button" variant="ghost" size="sm" width="full" justifyContent="start" aria-label={`Toggle ingredients for ${recipe.title}`}>
            <Icon as={LuCookingPot} color="colorPalette.fg" boxSize="4" aria-hidden="true" />
            <Heading as="span" role="heading" aria-level={3} fontSize="sm">Ingredients</Heading>
            <Badge variant="subtle" borderRadius="full">
              {recipe.recipe_ingredients.length}
            </Badge>
            <Collapsible.Indicator asChild marginInlineStart="auto" transition="transform 0.2s" _open={{ transform: "rotate(180deg)" }}>
              <LuChevronDown aria-hidden="true" />
            </Collapsible.Indicator>
          </Button>
          </Collapsible.Trigger>
          <Collapsible.Content>
          <Box paddingTop="3">
          {recipe.recipe_ingredients.length === 0 ? (
            <Text fontSize="sm" color="fg.muted">No ingredients listed.</Text>
          ) : (
            <Box as="ul" listStyleType="none" margin="0" padding="0">
              {recipe.recipe_ingredients.map((ingredient) => (
                <Box
                  as="li"
                  key={ingredient.id}
                  paddingBlock="2"
                  borderBottomWidth="1px"
                  borderColor="border.subtle"
                  _last={{ borderBottomWidth: "0", paddingBottom: "0" }}
                >
                  <HStack justifyContent="space-between" align="start" gap="3">
                    <Box minW="0">
                      <Text fontSize="sm" fontWeight="medium" overflowWrap="anywhere">
                        {ingredient.ingredients.name}
                      </Text>
                      {ingredient.notes && (
                        <Text fontSize="xs" color="fg.muted" marginTop="1" overflowWrap="anywhere">
                          {ingredient.notes}
                        </Text>
                      )}
                    </Box>
                    {(ingredient.quantity !== null || ingredient.unit) && (
                      <Text
                        fontSize="sm"
                        color="fg.muted"
                        fontVariantNumeric="tabular-nums"
                        textAlign="end"
                        flexShrink="0"
                        maxW="45%"
                        overflowWrap="anywhere"
                      >
                        {ingredient.quantity !== null ? `${ingredient.quantity} ` : ""}
                        {ingredient.unit}
                      </Text>
                    )}
                  </HStack>
                </Box>
              ))}
            </Box>
          )}
          </Box>
          </Collapsible.Content>
        </Box>
        </Collapsible.Root>
      </VStack>
    </Box>
  );
};
