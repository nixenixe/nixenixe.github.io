import { routes } from "@/routes";
import { HStack, Link, VStack } from "@chakra-ui/react";
import { Link as ReactLink } from "react-router-dom";

interface MenuItemsProps {
  isMobile?: boolean;
  isLoggedIn: boolean;
  toggleMobileMenu?: () => void;
}

const menuItems = [
  { label: "To-do", path: routes.HOME },
  { label: "Vacation", path: routes.VACATION },
  { label: "JavaZone", path: routes.JAVAZONE.PROGRAM, public: true },
  { label: "Products", path: routes.PRODUCTS },
  { label: "Workouts", path: routes.WORKOUTS },
  { label: "Meals", path: routes.MEALS.PLANNER }
];

export const MenuItems = ({ isMobile = false, isLoggedIn, toggleMobileMenu }: MenuItemsProps) => {
  const Tag = isMobile ? VStack : HStack;

  const getMenuItems = () => {
    return menuItems.filter(item => isLoggedIn || (!isLoggedIn && item.public));
  };

  return (
    <Tag>
      {getMenuItems().map((item) => (
        <Link
          key={item.path}
          asChild
          variant="underline"
          fontWeight="bold"
          fontSize={isMobile ? "2xl" : "md"}
          padding={isMobile ? "4" : "2"}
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
