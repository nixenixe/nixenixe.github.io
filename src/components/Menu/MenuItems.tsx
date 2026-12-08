import { routes } from "@/routes";
import { Box, HStack, Icon, Link, VStack } from "@chakra-ui/react";
import type { IconType } from "react-icons";
import { LuDumbbell, LuListChecks, LuPackage, LuUtensils } from "react-icons/lu";
import { Link as ReactLink, matchPath, useLocation } from "react-router-dom";

interface MenuItemsProps {
  isMobile?: boolean;
  showPrivateItems: boolean;
  toggleMobileMenu?: () => void;
}

interface MenuItem {
  label: string;
  icon: IconType;
  path: string;
  match?: string;
  public?: boolean;
}

const menuItems: MenuItem[] = [
  { label: "To-do", icon: LuListChecks, path: routes.TODO },
  // { label: "JavaZone", path: routes.JAVAZONE.PROGRAM, match: routes.JAVAZONE.ROOT, public: true },
  { label: "Products", icon: LuPackage, path: routes.PRODUCTS },
  { label: "Workouts", icon: LuDumbbell, path: routes.WORKOUTS },
  { label: "Meals", icon: LuUtensils, path: routes.MEALS.PLANNER, match: routes.MEALS.ROOT },
];

export const MenuItems = ({ isMobile = false, showPrivateItems, toggleMobileMenu }: MenuItemsProps) => {
  const Tag = isMobile ? VStack : HStack;
  const { pathname } = useLocation();
  const visibleItems = menuItems.filter((item) => showPrivateItems || item.public);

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
