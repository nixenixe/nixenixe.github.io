import { FullPageSpinner } from "@/components/FullPageSpinner";
import { Message } from "@/components/Message";
import type { FetchResultWithData } from "@/types";
import { Badge, Box, Flex, Heading, HStack, Separator, SimpleGrid, Text, VStack } from "@chakra-ui/react";
import { useEffect, useState } from "react";
import { getChores } from "./server";
import { recurrenceLabels, type ChoreWithDetails } from "./types";
import { ChoreCategoriesPanel } from "./ChoreCategoriesPanel";
import { AddChoreDialog } from "./AddChoreDialog";
import { ArchivedChoresDialog } from "./ArchivedChoresDialog";
import { DeleteChorePopover } from "./DeleteChorePopover";

export const ChoreListPage = () => {
  const [chores, setChores] = useState<FetchResultWithData<ChoreWithDetails[]> | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getChores().then(
      (result) => { if (active) setChores(result); },
      () => { if (active) setChores("ERROR"); },
    );
    return () => { active = false; };
  }, [loadAttempt]);

  const refreshChores = () => {
    setChores(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const renderChores = () => {
    if (chores === null) return <FullPageSpinner />;

    if (chores === "ERROR") {
      return (
        <Message type="error" onRetry={() => {
          setChores(null);
          setLoadAttempt((attempt) => attempt + 1);
        }}>
          Couldn't load chores. Please try again.
        </Message>
      );
    }

    if (chores.length === 0) {
      return <Text role="status" color="fg.muted">No chores yet.</Text>;
    }

    return (
      <SimpleGrid columns={{ base: 1, md: 2, xl: 3 }} gap="4" role="list" aria-label="Chores">
        {chores.map((chore) => (
          <Box
            key={chore.id}
            role="listitem"
            borderWidth="1px"
            borderColor="border"
            borderRadius="lg"
            backgroundColor="bg.panel"
            padding={{ base: "4", md: "6" }}
            shadow="sm"
            minW="0"
            overflowWrap="anywhere"
          >
            <VStack align="stretch" gap="3">
              <HStack justifyContent="space-between" align="start" gap="2">
                <Heading as="h2" size="md">{chore.name}</Heading>
                <HStack gap="1" flexShrink="0">
                  {chore.recurrence_type === "ONE_OFF" ? (
                    <DeleteChorePopover chore={chore} onDeleted={refreshChores} />
                  ) : (
                    <AddChoreDialog chore={chore} onAdded={refreshChores} />
                  )}
                </HStack>
              </HStack>
              <HStack gap="2" wrap="wrap">
                {chore.chore_categories && (
                  <Badge>{chore.chore_categories.name}</Badge>
                )}
                <Badge>{recurrenceLabels[chore.recurrence_type]}</Badge>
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

  return (
    <Flex direction={{ base: "column", lg: "row" }} align="stretch" gap="6">
      <Box flex="1" minW="0">
        <HStack marginBottom="4" wrap="wrap">
          <AddChoreDialog onAdded={refreshChores} />
          <ArchivedChoresDialog onUnarchived={refreshChores} />
        </HStack>
        {renderChores()}
      </Box>
      <Separator display={{ base: "none", lg: "block" }} orientation="vertical" />
      <Separator display={{ base: "block", lg: "none" }} />
      <Box width={{ base: "full", lg: "64" }} flexShrink="0" minW="0">
        <ChoreCategoriesPanel onCategoriesChanged={refreshChores} />
      </Box>
    </Flex>
  );
};
