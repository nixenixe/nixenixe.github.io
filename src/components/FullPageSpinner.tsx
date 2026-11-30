import { HStack, Spinner, Text } from "@chakra-ui/react";

export const FullPageSpinner = () => {
  return (
    <HStack role="status" justify="center" gap="3" paddingBlock="16" width="full" color="fg.muted">
      <Spinner size="lg" borderWidth="3px" color="colorPalette.500" aria-hidden="true" />
      <Text fontSize="sm">Loading...</Text>
    </HStack>
  );
};
