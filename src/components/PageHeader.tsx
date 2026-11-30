import { Box, Flex, Heading } from "@chakra-ui/react";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  actions?: ReactNode;
}

export const PageHeader = ({ title, actions }: PageHeaderProps) => (
  <Flex align="center" justify="space-between" wrap="wrap" gap="4" marginBottom="6">
    <Box flex="1" minW="0">
      <Heading as="h1" fontSize={{ base: "2xl", md: "3xl" }} lineHeight="short" overflowWrap="anywhere">
        {title}
      </Heading>
    </Box>
    {actions && <Box width={{ base: "full", md: "auto" }} maxW="full">{actions}</Box>}
  </Flex>
);
