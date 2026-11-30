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
    theme: {
      semanticTokens: {
        colors: {
          bg: {
            DEFAULT: { value: { _dark: "#202024" } },
            subtle: { value: { _dark: "#242428" } },
            panel: { value: { _dark: "#28282e" } },
            muted: { value: { _dark: "#303036" } },
            emphasized: { value: { _dark: "#37373f" } },
          },
          border: {
            DEFAULT: { value: { _dark: "#45454d" } },
            subtle: { value: { _dark: "#303036" } },
            muted: { value: { _dark: "#36363e" } },
            emphasized: { value: { _dark: "#5b5b65" } },
          },
        },
      },
    },
    globalCss: {
      html: { colorPalette },
      body: {
        backgroundColor: { base: "#faf9f7", _dark: "bg" },
        color: "fg",
        lineHeight: "1.5",
      },
      "h1, h2, h3": { letterSpacing: "-0.02em" },
    },
  })), [colorPalette]);

  return (
    <ChakraProvider value={system}>
      <ThemeProvider
        attribute="class"
        defaultTheme="light"
        disableTransitionOnChange
        enableSystem={false}
        {...props}
      />
    </ChakraProvider>
  );
}
