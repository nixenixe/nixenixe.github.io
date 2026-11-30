"use client";

import {
  ChakraProvider,
  createSystem,
  defaultConfig,
  defineConfig,
} from "@chakra-ui/react";
import { ThemeProvider, type ThemeProviderProps } from "next-themes";
import { useMemo } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { routes } from "@/routes";

const routePalettes = [
  { path: routes.HOME, colorPalette: "blue" },
  { path: routes.JAVAZONE.ROOT, colorPalette: "orange" },
  { path: routes.PRODUCTS, colorPalette: "pink" },
  { path: routes.WORKOUTS, colorPalette: "cyan" },
  { path: routes.VACATION, colorPalette: "green" },
  { path: routes.MEALS.ROOT, colorPalette: "purple" },
];

export function Provider(props: ThemeProviderProps) {
  const { pathname } = useLocation();
  const colorPalette = routePalettes.find(({ path }) => matchPath(path, pathname))?.colorPalette ?? "green";
  const system = useMemo(() => createSystem(defaultConfig, defineConfig({
    globalCss: {
      html: { colorPalette },
    },
  })), [colorPalette]);

  return (
    <ChakraProvider value={system}>
      <ThemeProvider
        attribute="class"
        forcedTheme="light"
        defaultTheme="light"
        disableTransitionOnChange
        enableSystem={false}
        {...props}
      />
    </ChakraProvider>
  );
}
