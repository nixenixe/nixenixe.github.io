import { IconButton } from "@chakra-ui/react";
import { useTheme } from "next-themes";
import { LuMoon, LuSun } from "react-icons/lu";

export const ThemeToggle = () => {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <IconButton
      type="button"
      role="switch"
      aria-label="Dark theme"
      aria-checked={isDark}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      variant="ghost"
      borderRadius="full"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <LuSun aria-hidden="true" /> : <LuMoon aria-hidden="true" />}
    </IconButton>
  );
};
