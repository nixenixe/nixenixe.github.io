import { getVisibleMenuItems } from "@/navigation";
import { UserContext } from "@/types";
import { Box, HStack, Icon, Link, VStack } from "@chakra-ui/react";
import { useContext } from "react";
import { Link as ReactLink, matchPath, useLocation } from "react-router-dom";

interface MenuItemsProps {
  isMobile?: boolean;
  toggleMobileMenu?: () => void;
}

export const MenuItems = ({ isMobile = false, toggleMobileMenu }: MenuItemsProps) => {
  const Tag = isMobile ? VStack : HStack;
  const { pathname } = useLocation();
  const userContext = useContext(UserContext);
  const visibleItems = getVisibleMenuItems(userContext?.user);

  return (
    <Tag align={isMobile ? "stretch" : "center"} gap="2">
      {visibleItems.map((item) => (
        <Link
          key={item.path}
          asChild
          variant="plain"
          aria-current={matchPath(item.match ?? item.path, pathname) ? "page" : undefined}
          fontWeight="medium"
          fontSize={isMobile ? "md" : "sm"}
          color="fg.muted"
          gap="2.5"
          paddingInlineStart="2"
          paddingInlineEnd="4"
          paddingBlock="2"
          minHeight="12"
          borderWidth="1px"
          borderColor="transparent"
          borderRadius="full"
          _hover={{ backgroundColor: "bg.subtle", borderColor: "border", color: "fg", textDecoration: "none" }}
          _currentPage={{
            backgroundColor: "colorPalette.subtle",
            borderColor: "colorPalette.muted",
            color: "colorPalette.fg",
            fontWeight: "semibold",
          }}
        >
          <ReactLink
            to={item.path}
            onClick={toggleMobileMenu}
          >
            <Box
              as="span"
              display="inline-flex"
              alignItems="center"
              justifyContent="center"
              boxSize="8"
              flexShrink="0"
              borderRadius="full"
              backgroundColor="bg.panel"
              color="colorPalette.fg"
              aria-hidden="true"
            >
              <Icon as={item.icon} boxSize="4" />
            </Box>
            {item.label}
          </ReactLink>
        </Link>
      ))}
    </Tag>
  );
};
