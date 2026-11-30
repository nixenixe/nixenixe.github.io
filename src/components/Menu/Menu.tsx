import { Box, Flex } from "@chakra-ui/react";
import { HomeLogoLink } from "../Logo";
import { MobileMenu } from "./MobileMenu";
import { MenuItems } from "./MenuItems";
import { ProfileIconPopover } from "./ProfileIconPopover";
import { ThemeToggle } from "./ThemeToggle";
import { routes } from "@/routes";

interface MenuProps {
  showPrivateItems: boolean;
}

export const Menu = ({ showPrivateItems }: MenuProps) => {
  return (
    <Flex
      as="header"
      align="center"
      justify="space-between"
      gap="4"
      px={{ base: "4", md: "8" }}
      py={3}
      w="100%"
      mx="auto"
      bg="bg.panel"
      borderBottomWidth="1px"
      borderColor="border.muted"
      minHeight="72px"
    >
      <HomeLogoLink to={showPrivateItems ? routes.HOME : routes.JAVAZONE.PROGRAM} />

      <Box as="nav" aria-label="Main navigation" display={{ base: "none", lg: "block" }} flex="1" minW="0">
        <MenuItems showPrivateItems={showPrivateItems} />
      </Box>

      <Flex align="center" gap="2">
        <ThemeToggle />
        <ProfileIconPopover />
        <Box display={{ base: "block", lg: "none" }}>
          <MobileMenu showPrivateItems={showPrivateItems} />
        </Box>
      </Flex>
    </Flex>
  );
};
