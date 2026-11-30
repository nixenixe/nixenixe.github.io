import { VStack } from "@chakra-ui/react";

interface NarrowCenteredPageProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export const NarrowCenteredPage: React.FC<NarrowCenteredPageProps> = ({
  children,
  asChild = false,
}) => {
  return (
    <VStack
      gap={6}
      align="stretch"
      maxW="md"
      width="full"
      mx="auto"
      mt={{ base: "4", md: "10" }}
      padding={{ base: "5", md: "8" }}
      borderWidth="1px"
      borderColor="border.muted"
      borderRadius="xl"
      backgroundColor="bg.panel"
      boxShadow="sm"
      asChild={asChild}
    >
      {children}
    </VStack>
  );
};
