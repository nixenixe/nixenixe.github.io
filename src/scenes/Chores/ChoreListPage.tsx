import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import {
  Badge,
  Box,
  CloseButton,
  Flex,
  Heading,
  HStack,
  Icon,
  Input,
  InputGroup,
  NativeSelect,
  Separator,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { LuSearch } from "react-icons/lu";
import { getChores } from "./server";
import {
  recurrenceLabels,
  type ChoreCategory,
  type ChoreWithDetails,
} from "./types";
import { ChoreCategoriesPanel } from "./ChoreCategoriesPanel";
import { AddChoreDialog } from "./AddChoreDialog";
import { ArchivedChoresDialog } from "./ArchivedChoresDialog";
import { DeleteChorePopover } from "./DeleteChorePopover";
import { getCategoryColors } from "./categoryColor";
import { recurrenceIcons } from "./recurrenceIcons";

const sortOptions = [
  { value: "name", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
  { value: "category", label: "Category (A–Z)" },
  { value: "duration", label: "Duration (shortest first)" },
  { value: "duration-desc", label: "Duration (longest first)" },
] as const;

const recurrenceBadgePalettes = {
  FIXED: "blue",
  COMPLETION_BASED: "teal",
  ONE_OFF: "purple",
};

export const ChoreListPage = () => {
  const [chores, setChores] = useState<FetchResultWithData<
    ChoreWithDetails[]
  > | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] =
    useState<(typeof sortOptions)[number]["value"]>("name");
  const [categoryFilter, setCategoryFilter] = useState<
    ChoreCategory | "uncategorized" | null
  >(null);
  const [recurrenceFilter, setRecurrenceFilter] = useState("");
  const [allCategories, setAllCategories] = useState<ChoreCategory[]>([]);
  const categoryColors = getCategoryColors(allCategories);

  const categoriesById = new Map<string, ChoreCategory>();
  if (categoryFilter && categoryFilter !== "uncategorized") {
    categoriesById.set(categoryFilter.id, categoryFilter);
  }
  if (Array.isArray(chores)) {
    for (const { chore_categories: category } of chores) {
      if (category) categoriesById.set(category.id, category);
    }
  }
  const categories = [...categoriesById.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    getChores().then(
      (result) => {
        if (active) setChores(result);
      },
      () => {
        if (active) setChores("ERROR");
      },
    );
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const refreshChores = () => {
    setChores(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const renderChores = () => {
    if (chores === null) return <FullPageSpinner />;

    if (chores === "ERROR") {
      return (
        <Message
          type="error"
          onRetry={() => {
            setChores(null);
            setLoadAttempt((attempt) => attempt + 1);
          }}
        >
          Couldn't load chores. Please try again.
        </Message>
      );
    }

    if (chores.length === 0) {
      return (
        <Text role="status" color="fg.muted">
          No chores yet.
        </Text>
      );
    }

    const query = searchQuery.trim().toLowerCase();
    const filteredChores = chores.filter((chore) => {
      if (categoryFilter === "uncategorized" && chore.chore_categories)
        return false;
      if (
        categoryFilter &&
        categoryFilter !== "uncategorized" &&
        chore.chore_categories?.id !== categoryFilter.id
      )
        return false;
      if (recurrenceFilter && chore.recurrence_type !== recurrenceFilter)
        return false;
      return (
        !query ||
        [chore.name, chore.description, chore.chore_categories?.name].some(
          (value) => value?.toLowerCase().includes(query),
        )
      );
    });
    if (filteredChores.length === 0) {
      return (
        <Text role="status" color="fg.muted">
          {categoryFilter || recurrenceFilter
            ? "No chores match your filters."
            : "No chores match your search."}
        </Text>
      );
    }

    const sortedChores = filteredChores.sort((a, b) => {
      const byName = a.name.localeCompare(b.name);
      switch (sortBy) {
        case "name-desc":
          return -byName;
        case "category": {
          const aCategory = a.chore_categories;
          const bCategory = b.chore_categories;
          if (!aCategory) return bCategory ? 1 : byName;
          if (!bCategory) return -1;
          return aCategory.name.localeCompare(bCategory.name) || byName;
        }
        case "duration":
          return a.duration_minutes - b.duration_minutes || byName;
        case "duration-desc":
          return b.duration_minutes - a.duration_minutes || byName;
        case "name":
          return byName;
      }
    });

    return (
      <SimpleGrid
        columns={{ base: 1, md: 2, xl: 3 }}
        gap="4"
        role="list"
        aria-label="Chores"
      >
        {sortedChores.map((chore) => (
          <Box
            key={chore.id}
            role="listitem"
            borderWidth="1px"
            borderColor="border"
            borderLeftWidth="4px"
            borderLeftColor={
              chore.chore_categories &&
              categoryColors.has(chore.chore_categories.id)
                ? "var(--chore-category-color)"
                : "border"
            }
            css={
              chore.chore_categories
                ? {
                    "--chore-category-color": categoryColors.get(
                      chore.chore_categories.id,
                    ),
                  }
                : undefined
            }
            borderRadius="lg"
            backgroundColor="bg.panel"
            padding={{ base: "4", md: "6" }}
            shadow="sm"
            minW="0"
            overflowWrap="anywhere"
          >
            <VStack align="stretch" gap="3">
              <HStack justifyContent="space-between" align="start" gap="2">
                <Heading
                  as="h2"
                  size="md"
                  display="flex"
                  alignItems="start"
                  gap="2"
                  minW="0"
                >
                  <Icon
                    as={recurrenceIcons[chore.recurrence_type]}
                    boxSize="4"
                    flexShrink="0"
                    marginTop="1"
                    color="fg.muted"
                    aria-hidden="true"
                  />
                  <span>{chore.name}</span>
                </Heading>
                <HStack gap="1" flexShrink="0">
                  {chore.recurrence_type === "ONE_OFF" ? (
                    <DeleteChorePopover
                      chore={chore}
                      onDeleted={refreshChores}
                    />
                  ) : (
                    <AddChoreDialog chore={chore} onAdded={refreshChores} />
                  )}
                </HStack>
              </HStack>
              <HStack gap="2" wrap="wrap">
                {chore.chore_categories && (
                  <Badge
                    backgroundColor={
                      categoryColors.has(chore.chore_categories.id)
                        ? "var(--chore-category-color)"
                        : undefined
                    }
                    color={
                      categoryColors.has(chore.chore_categories.id)
                        ? "gray.950"
                        : undefined
                    }
                  >
                    {chore.chore_categories.name}
                  </Badge>
                )}
                <Badge
                  colorPalette={recurrenceBadgePalettes[chore.recurrence_type]}
                >
                  {recurrenceLabels[chore.recurrence_type]}
                </Badge>
                <Text fontSize="sm" color="fg.muted">
                  {chore.duration_minutes} min
                </Text>
              </HStack>
              {chore.description && (
                <Text fontSize="sm" color="fg.muted" whiteSpace="pre-wrap">
                  {chore.description}
                </Text>
              )}
            </VStack>
          </Box>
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
    <Flex direction={{ base: "column", lg: "row" }} align="stretch" gap="6">
      <Box flex="1" minW="0">
        <HStack marginBottom="4" wrap="wrap">
          <AddChoreDialog onAdded={refreshChores} />
          <ArchivedChoresDialog onUnarchived={refreshChores} />
          <InputGroup
            startElement={<LuSearch aria-hidden="true" />}
            flex="1"
            minW="min(100%, 12rem)"
            maxW="md"
            endElement={endElement}
          >
            <Input
              ref={inputRef}
              type="search"
              aria-label="Search chores"
              placeholder="Search chores..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.currentTarget.value)}
            />
          </InputGroup>
          <NativeSelect.Root width={{ base: "full", md: "52" }}>
            <NativeSelect.Field
              aria-label="Sort chores by"
              value={sortBy}
              onChange={(event) => {
                const option = sortOptions.find(
                  ({ value }) => value === event.currentTarget.value,
                );
                if (option) setSortBy(option.value);
              }}
            >
              {sortOptions.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </HStack>
        <HStack marginBottom="4" wrap="wrap">
          <NativeSelect.Root width={{ base: "full", sm: "52" }}>
            <NativeSelect.Field
              aria-label="Filter chores by category"
              value={
                categoryFilter === "uncategorized"
                  ? categoryFilter
                  : (categoryFilter?.id ?? "")
              }
              onChange={(event) => {
                const value = event.currentTarget.value;
                setCategoryFilter(
                  value === "uncategorized"
                    ? value
                    : (categoriesById.get(value) ?? null),
                );
              }}
            >
              <option value="">All categories</option>
              <option value="uncategorized">Uncategorized</option>
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
          <NativeSelect.Root width={{ base: "full", sm: "52" }}>
            <NativeSelect.Field
              aria-label="Filter chores by recurrence type"
              value={recurrenceFilter}
              onChange={(event) =>
                setRecurrenceFilter(event.currentTarget.value)
              }
            >
              <option value="">All recurrence types</option>
              {Object.entries(recurrenceLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect.Field>
            <NativeSelect.Indicator />
          </NativeSelect.Root>
        </HStack>
        {renderChores()}
      </Box>
      <Separator
        display={{ base: "none", lg: "block" }}
        orientation="vertical"
      />
      <Separator display={{ base: "block", lg: "none" }} />
      <Box width={{ base: "full", lg: "64" }} flexShrink="0" minW="0">
        <ChoreCategoriesPanel
          onCategoriesChanged={refreshChores}
          onCategoriesLoaded={setAllCategories}
        />
      </Box>
    </Flex>
  );
};
