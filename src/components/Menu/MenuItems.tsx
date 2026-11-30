import { routes } from "@/routes";
import { HStack, Link, VStack } from "@chakra-ui/react";
import { Link as ReactLink, matchPath, useLocation } from "react-router-dom";

interface MenuItemsProps {
  isMobile?: boolean;
  showPrivateItems: boolean;
  toggleMobileMenu?: () => void;
}

const menuItems = [
  { label: "To-do", path: routes.HOME },
  { label: "Vacation", path: routes.VACATION },
  { label: "JavaZone", path: routes.JAVAZONE.PROGRAM, match: routes.JAVAZONE.ROOT, public: true },
  { label: "Products", path: routes.PRODUCTS },
  { label: "Workouts", path: routes.WORKOUTS },
  { label: "Meals", path: routes.MEALS.PLANNER, match: routes.MEALS.ROOT },
];

export const MenuItems = ({ isMobile = false, showPrivateItems, toggleMobileMenu }: MenuItemsProps) => {
  const Tag = isMobile ? VStack : HStack;
  const { pathname } = useLocation();
  const visibleItems = menuItems.filter((item) => showPrivateItems || item.public);

  return (
    <Tag align={isMobile ? "stretch" : "center"} gap="1">
      {visibleItems.map((item) => (
        <Link
          key={item.path}
          asChild
          variant="plain"
          aria-current={matchPath(item.match ?? item.path, pathname) ? "page" : undefined}
          fontWeight="medium"
          fontSize={isMobile ? "md" : "sm"}
          color="fg.muted"
          paddingInline="3"
          paddingBlock="2"
          minHeight="11"
          borderRadius="lg"
          _hover={{ backgroundColor: "bg.muted", color: "fg", textDecoration: "none" }}
          _currentPage={{ backgroundColor: "colorPalette.subtle", color: "colorPalette.fg", fontWeight: "semibold" }}
        >
          <ReactLink
            to={item.path}
            onClick={() => {
              if (isMobile) {
                toggleMobileMenu?.();
              }
            }}
          >
            {item.label}
          </ReactLink>
        </Link>
      ))}
    </Tag>
  );
};
