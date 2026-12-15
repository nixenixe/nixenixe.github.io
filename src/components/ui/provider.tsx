"use client";

import {
  ChakraProvider,
  createSystem,
  defaultConfig,
  defineConfig,
  defineSlotRecipe,
} from "@chakra-ui/react";
import { dialogAnatomy } from "@chakra-ui/react/anatomy";
import { ThemeProvider, type ThemeProviderProps } from "next-themes";

const system = createSystem(defaultConfig, defineConfig({
  theme: {
    slotRecipes: {
      dialog: defineSlotRecipe({
        slots: dialogAnatomy.keys(),
        defaultVariants: { scrollBehavior: "inside" },
        variants: {
          scrollBehavior: {
            inside: {
              content: {
                maxH: "calc(100% - 2rem)",
                my: "4",
                "& > form": {
                  display: "flex",
                  flexDirection: "column",
                  minH: "0",
                },
              },
              footer: { flexShrink: 0 },
            },
            outside: {},
          },
        },
      }),
    },
    tokens: {
      colors: {
        green: {
          50: { value: "#f3f7f1" },
          100: { value: "#e5eedf" },
          200: { value: "#ccddc5" },
          300: { value: "#afc7a6" },
          400: { value: "#8fab86" },
          500: { value: "#6d8b65" },
          600: { value: "#526e4c" },
          700: { value: "#40563c" },
          800: { value: "#334430" },
          900: { value: "#293728" },
          950: { value: "#1b251b" },
        },
      },
    },
    semanticTokens: {
      colors: {
        green: {
          solid: { value: "{colors.green.300}" },
          contrast: { value: "{colors.gray.950}" },
          fg: { value: { _light: "{colors.gray.800}", _dark: "{colors.green.50}" } },
          subtle: { value: { _light: "{colors.green.100}", _dark: "#50594d" } },
          muted: { value: { _light: "{colors.green.200}", _dark: "#5b6656" } },
          emphasized: { value: { _light: "{colors.green.300}", _dark: "#62705a" } },
          border: { value: { _light: "{colors.green.500}", _dark: "{colors.green.400}" } },
          focusRing: { value: { _light: "{colors.green.500}", _dark: "{colors.green.300}" } },
        },
        bg: {
          DEFAULT: { value: { _light: "#fff7f9", _dark: "#363337" } },
          subtle: { value: { _light: "#fff1f4", _dark: "#3a373b" } },
          panel: { value: { _light: "#fffbfc", _dark: "#3e3a3f" } },
          muted: { value: { _light: "#f9e9ee", _dark: "#474046" } },
          emphasized: { value: { _light: "#f0d7df", _dark: "#524a51" } },
          success: { value: "{colors.green.subtle}" },
        },
        fg: {
          DEFAULT: { value: { _light: "#3e3339", _dark: "#faf3f6" } },
          muted: { value: { _light: "#78676d", _dark: "#d0c3c9" } },
        },
        border: {
          DEFAULT: { value: { _light: "#ead5dd", _dark: "#61555d" } },
          subtle: { value: { _light: "#faedf1", _dark: "#474046" } },
          muted: { value: { _light: "#f2e1e7", _dark: "#51464e" } },
          emphasized: { value: { _light: "#d5b5c1", _dark: "#7a6a74" } },
        },
      },
    },
  },
  globalCss: {
    html: { colorPalette: "green" },
    body: {
      backgroundColor: "bg",
      color: "fg",
      lineHeight: "1.5",
    },
    "h1, h2, h3": { letterSpacing: "-0.02em" },
  },
}));

export function Provider(props: ThemeProviderProps) {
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
