import { Box, Flex } from "@chakra-ui/react";
import { MobileMenu } from "./MobileMenu";
import { MenuItems } from "./MenuItems";
import { ProfileIconPopover } from "./ProfileIconPopover";

export const Menu = () => {
  return (
    <Flex
      as="header"
      align="center"
      justify="space-between"
      gap={{ base: "2", md: "4" }}
      px={{ base: "4", md: "8" }}
      py="3"
      w="100%"
      mx="auto"
      bg="bg.panel"
      borderBottomWidth="1px"
      borderColor="border.muted"
      minHeight="72px"
    >
      <Box as="nav" aria-label="Main navigation" display={{ base: "none", lg: "flex" }} justifyContent="center" flex="1" minW="0">
        <MenuItems />
      </Box>

      <Flex align="center" gap="2" marginStart="auto">
        <ProfileIconPopover />
        <Box display={{ base: "block", lg: "none" }}>
          <MobileMenu />
        </Box>
      </Flex>
    </Flex>
  );
};
