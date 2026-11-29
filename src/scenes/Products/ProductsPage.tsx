import {
  Badge,
  Box,
  Button,
  Collapsible,
  Heading,
  HStack,
  Icon,
  Input,
  InputGroup,
  Popover,
  Portal,
  Separator,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import type { IconType } from "react-icons";
import { GiComb, GiLipstick, GiPerfumeBottle } from "react-icons/gi";
import {
  LuArrowDown,
  LuArrowUp,
  LuArrowUpDown,
  LuBath,
  LuCalendarClock,
  LuChevronDown,
  LuDroplets,
  LuHouse,
  LuPackage,
  LuPackageOpen,
  LuSearch,
} from "react-icons/lu";
import { categoryLabels, type Category, type ProductWithUsage } from "./types";
import { ProductDialog } from "./ProductDialog";
import { ProductUsageDialog } from "./ProductUsageDialog";
import { AdjustProductStockPopover } from "./AdjustProductStockPopover";
import { ArchivedProductsDialog } from "./ArchivedProductsDialog";
import { openNewPackage } from "./server";
import { toaster } from "@/components/ui/toaster";
import { ProductUsageStats } from "./ProductUsageStats";
import { getEstimatedNextOpeningDate, getNextOpeningBadgeColor } from "./utils";

type SortKey = "name" | "category" | "stock" | "nextOpening";

const categoryIcons: Record<Category, IconType> = {
  HAIR: GiComb,
  SKIN: LuDroplets,
  BODY: LuBath,
  MAKEUP: GiLipstick,
  FRAGRANCE: GiPerfumeBottle,
  ESSENTIALS: LuHouse,
};

const sortOptions: { key: SortKey; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "category", label: "Category" },
  { key: "stock", label: "Stock" },
  { key: "nextOpening", label: "Next opening" },
];

interface ProductsPageProps {
  products: ProductWithUsage[];
  refreshProducts: () => Promise<void>;
}

export const ProductsPage = ({
  products,
  refreshProducts,
}: ProductsPageProps) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [openingProductId, setOpeningProductId] = useState<string | null>(null);
  const [confirmingProductId, setConfirmingProductId] = useState<string | null>(
    null,
  );
  const [sortBy, setSortBy] = useState<{
    by: SortKey;
    direction: "asc" | "desc";
  }>({ by: "category", direction: "asc" });

  const onOpenNewPackage = async (productId: string) => {
    setOpeningProductId(productId);
    try {
      const result = await openNewPackage(productId);
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't open a new unit. Please try again later.",
          type: "error",
        });
        return;
      }

      toaster.create({
        title: "New unit opened successfully.",
        type: "success",
      });
      setConfirmingProductId(null);
      await refreshProducts();
    } finally {
      setOpeningProductId(null);
    }
  };

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );
  const nextOpeningDates = new Map<string, number | null>();
  if (sortBy.by === "nextOpening") {
    for (const product of filteredProducts) {
      const estimate = getEstimatedNextOpeningDate(product.product_usage);
      nextOpeningDates.set(
        product.id,
        estimate === null || estimate === "ERROR" ? null : estimate.getTime(),
      );
    }
  }

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    const nameComparison = a.name.localeCompare(b.name, "nb", {
      sensitivity: "base",
    });
    let comparison: number;
    if (sortBy.by === "nextOpening") {
      const aDate = nextOpeningDates.get(a.id);
      const bDate = nextOpeningDates.get(b.id);
      if (aDate == null && bDate == null) return nameComparison;
      if (aDate == null) return 1;
      if (bDate == null) return -1;
      comparison = aDate - bDate;
    } else {
      comparison =
        sortBy.by === "stock"
          ? a.stock - b.stock
          : sortBy.by === "category"
            ? categoryLabels[a.category].localeCompare(
                categoryLabels[b.category],
                "nb",
              )
            : nameComparison;
    }

    return comparison
      ? comparison * (sortBy.direction === "asc" ? 1 : -1)
      : nameComparison;
  });

  return (
    <Box marginInline={{ base: "0", md: "12" }}>
      <HStack
        w="full"
        justifyContent="space-between"
        marginBottom="4"
        gap="4"
        wrap="wrap"
      >
        <Heading as="h1" fontSize="2xl">
          Products
        </Heading>
        <HStack gap="3" w={{ base: "full", md: "auto" }} wrap="wrap">
          <InputGroup
            startElement={<LuSearch aria-hidden="true" />}
            flex={{ base: "1 1 100%", md: "1" }}
            minW="0"
          >
            <Input
              type="search"
              aria-label="Search products"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </InputGroup>
          <ArchivedProductsDialog refreshProducts={refreshProducts} />
          <ProductDialog refreshProducts={refreshProducts} />
        </HStack>
      </HStack>
      {products.length === 0 ? (
        <Text>No products yet.</Text>
      ) : (
        <>
          <HStack gap="2" wrap="wrap" marginBottom="6">
            <Text fontSize="sm">Sort by:</Text>
            {sortOptions.map(({ key, label }) => (
              <Button
                key={key}
                variant="ghost"
                size="sm"
                aria-label={`Sort by ${label.toLowerCase()}${
                  sortBy.by === key
                    ? `, currently ${sortBy.direction === "asc" ? "ascending" : "descending"}`
                    : ""
                }`}
                aria-pressed={sortBy.by === key}
                onClick={() =>
                  setSortBy((current) => ({
                    by: key,
                    direction:
                      current.by === key && current.direction === "asc"
                        ? "desc"
                        : "asc",
                  }))
                }
              >
                {label}
                {sortBy.by !== key ? (
                  <LuArrowUpDown />
                ) : sortBy.direction === "asc" ? (
                  <LuArrowUp />
                ) : (
                  <LuArrowDown />
                )}
              </Button>
            ))}
          </HStack>
          {sortedProducts.length === 0 && (
            <Text role="status">No products match your search.</Text>
          )}
          <SimpleGrid columns={{ base: 1 }} gap="6" w="full" role="list">
            {sortedProducts.map((product) => (
              <Collapsible.Root
                key={product.id}
                defaultOpen={false}
                lazyMount
                asChild
              >
                <Box
                  role="listitem"
                  borderWidth="1px"
                  borderColor="border"
                  borderRadius="lg"
                  padding={{ base: "4", md: "6" }}
                  shadow="sm"
                >
                  <Collapsible.Trigger
                    type="button"
                    aria-label={`Toggle details for ${product.name}`}
                    disabled={openingProductId === product.id}
                    w="full"
                    textAlign="start"
                    display="flex"
                    justifyContent="space-between"
                    alignItems="center"
                    gap="8"
                    cursor="pointer"
                    borderRadius="sm"
                    _focusVisible={{
                      outline: "2px solid",
                      outlineColor: "orange.400",
                      outlineOffset: "4px",
                    }}
                    _disabled={{ cursor: "not-allowed", opacity: 0.6 }}
                  >
                    <HStack
                      as="span"
                      gap="4"
                      align="end"
                      wrap="wrap"
                      minW="0"
                      flex="1"
                    >
                      <Icon
                        as={categoryIcons[product.category]}
                        boxSize="8"
                        flexShrink="0"
                        alignSelf="center"
                        aria-hidden="true"
                        color="orange.500"
                      />
                      <VStack
                        as="span"
                        alignItems="flex-start"
                        minW="0"
                        flex="1"
                        gap="0"
                      >
                        <Text
                          as="span"
                          color="fg.muted"
                          textStyle="xs"
                          fontWeight="semibold"
                          textTransform="uppercase"
                          letterSpacing="wide"
                        >
                          {categoryLabels[product.category]}
                        </Text>
                        <Heading
                          as="span"
                          role="heading"
                          aria-level={2}
                          size="lg"
                          overflowWrap="anywhere"
                        >
                          {product.name}
                        </Heading>
                      </VStack>
                      <HStack
                        as="span"
                        gap="2"
                        wrap="wrap"
                        w={{ base: "full", md: "auto" }}
                        minW="0"
                        maxW="full"
                      >
                        <Badge
                          colorPalette={
                            product.stock === 0
                              ? "red"
                              : product.stock <= 2
                                ? "orange"
                                : "green"
                          }
                          marginBottom="1"
                          maxW="full"
                          whiteSpace="normal"
                        >
                          <LuPackage aria-hidden="true" />
                          {product.stock} in stock
                        </Badge>
                        <Collapsible.Context>
                          {({ open }) => {
                            if (open) return null;
                            const nextOpening = getEstimatedNextOpeningDate(
                              product.product_usage,
                            );
                            return (
                              <Badge
                                marginBottom="1"
                                maxW="full"
                                whiteSpace="normal"
                                title="Estimated from your opening history"
                                colorPalette={getNextOpeningBadgeColor(
                                  nextOpening,
                                  now,
                                )}
                              >
                                <LuCalendarClock aria-hidden="true" />
                                {nextOpening === "ERROR" ? (
                                  "Next opening: Unavailable"
                                ) : nextOpening === null ? (
                                  "Next opening: -"
                                ) : (
                                  <>
                                    Next opening:{" "}
                                    <time dateTime={nextOpening.toISOString()}>
                                      {nextOpening.toLocaleDateString(
                                        undefined,
                                        {
                                          year: "numeric",
                                          month: "short",
                                          day: "numeric",
                                        },
                                      )}
                                    </time>
                                  </>
                                )}
                              </Badge>
                            );
                          }}
                        </Collapsible.Context>
                      </HStack>
                    </HStack>
                    <Collapsible.Indicator
                      asChild
                      boxSize="5"
                      flexShrink="0"
                      transition="transform 0.2s"
                      _open={{ transform: "rotate(180deg)" }}
                    >
                      <LuChevronDown aria-hidden="true" />
                    </Collapsible.Indicator>
                  </Collapsible.Trigger>
                  <Collapsible.Content>
                    <ProductUsageStats usage={product.product_usage} />
                    <Separator marginTop="5" marginBottom="4" />
                    <HStack gap="3" wrap="wrap">
                      <HStack gap="2" wrap="wrap">
                        <AdjustProductStockPopover
                          product={product}
                          refreshProducts={refreshProducts}
                        />
                        <ProductUsageDialog
                          product={product}
                          refreshProducts={refreshProducts}
                        />
                        <ProductDialog
                          product={product}
                          refreshProducts={refreshProducts}
                        />
                      </HStack>
                      <Popover.Root
                        open={confirmingProductId === product.id}
                        onOpenChange={({ open }) => {
                          if (openingProductId !== null) return;
                          setConfirmingProductId(open ? product.id : null);
                        }}
                        positioning={{ placement: "bottom-end" }}
                        closeOnEscape={openingProductId === null}
                        closeOnInteractOutside={openingProductId === null}
                        lazyMount
                        unmountOnExit
                      >
                        <Popover.Trigger asChild>
                          <Button
                            aria-label={`Open a new unit of ${product.name}`}
                            title={
                              product.stock === 0
                                ? "No stock available"
                                : "Open a new unit"
                            }
                            variant="solid"
                            size="sm"
                            marginStart={{ base: "0", md: "auto" }}
                            flex={{ base: "1 1 100%", md: "0 0 auto" }}
                            loading={openingProductId === product.id}
                            disabled={
                              openingProductId !== null || product.stock === 0
                            }
                          >
                            <LuPackageOpen aria-hidden="true" />
                            Open unit
                          </Button>
                        </Popover.Trigger>
                        <Portal>
                          <Popover.Positioner>
                            <Popover.Content>
                              <Popover.Arrow />
                              <Popover.Body>
                                <Popover.Title fontWeight="bold">
                                  Open a new unit?
                                </Popover.Title>
                                <HStack justifyContent="end" marginTop="4">
                                  <Popover.CloseTrigger asChild>
                                    <Button
                                      variant="outline"
                                      size="xs"
                                      disabled={openingProductId !== null}
                                    >
                                      Cancel
                                    </Button>
                                  </Popover.CloseTrigger>
                                  <Button
                                    size="xs"
                                    loading={openingProductId === product.id}
                                    disabled={
                                      openingProductId !== null ||
                                      product.stock === 0
                                    }
                                    onClick={() => onOpenNewPackage(product.id)}
                                  >
                                    Open unit
                                  </Button>
                                </HStack>
                              </Popover.Body>
                            </Popover.Content>
                          </Popover.Positioner>
                        </Portal>
                      </Popover.Root>
                    </HStack>
                  </Collapsible.Content>
                </Box>
              </Collapsible.Root>
            ))}
          </SimpleGrid>
        </>
      )}
    </Box>
  );
};
