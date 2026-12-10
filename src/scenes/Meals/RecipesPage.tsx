import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import {
  Button,
  CloseButton,
  HStack,
  Input,
  InputGroup,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { LuSearch } from "react-icons/lu";
import { RecipeDialog } from "./RecipeDialog";
import { RecipeBox } from "./RecipeBox";
import { getRecipes } from "./server";
import type { RecipeWithIngredients } from "./types";

export const RecipesPage = () => {
  const [recipes, setRecipes] = useState<FetchResultWithData<
    RecipeWithIngredients[]
  > | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const refreshRecipes = () => setLoadAttempt((attempt) => attempt + 1);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    getRecipes().then(
      (result) => {
        if (active) setRecipes(result);
      },
      () => {
        if (active) setRecipes("ERROR");
      },
    );
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const getContent = () => {
    if (recipes === null) return <FullPageSpinner />;
    if (recipes === "ERROR") {
      return (
        <VStack align="start" gap="3">
          <Message type="error">
            Couldn't load recipes. Please try again.
          </Message>
          <Button
            variant="outline"
            onClick={() => {
              setRecipes(null);
              refreshRecipes();
            }}
          >
            Retry
          </Button>
        </VStack>
      );
    }
    if (recipes.length === 0) return <Text>No recipes yet.</Text>;

    const filteredRecipes = recipes.filter((recipe) =>
      recipe.title.toLowerCase().includes(searchQuery.trim().toLowerCase()),
    );
    if (filteredRecipes.length === 0)
      return <Text role="status">No recipes match your search.</Text>;

    return (
      <SimpleGrid
        columns={{ base: 1, md: 2, xl: 3 }}
        gap="6"
        alignItems="start"
      >
        {filteredRecipes.map((recipe) => (
          <RecipeBox
            key={recipe.id}
            recipe={recipe}
            refreshRecipes={refreshRecipes}
          />
        ))}
      </SimpleGrid>
    );
  };

  const endElement = searchQuery ? (
    <CloseButton
      size="xs"
      onClick={() => {
        setSearchQuery("");
        inputRef.current?.focus();
      }}
      me="-2"
    />
  ) : undefined;

  return (
    <VStack align="stretch" gap="4">
      <HStack gap="3">
        <RecipeDialog refreshRecipes={refreshRecipes} />
        <InputGroup
          startElement={<LuSearch aria-hidden="true" />}
          flex="1"
          minW="0"
          maxW="md"
          endElement={endElement}
        >
          <Input
            ref={inputRef}
            type="search"
            aria-label="Search recipes"
            placeholder="Search recipes..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </InputGroup>
      </HStack>
      {getContent()}
    </VStack>
  );
};
