import {
  Badge,
  Box,
  Button,
  CloseButton,
  Collapsible,
  Heading,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  Popover,
  Portal,
  SegmentGroup,
  Separator,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import { useContext, useEffect, useRef, useState } from "react";
import { UserContext } from "@/types";
import { isAllowedUser } from "@/access";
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
  LuUpload,
} from "react-icons/lu";
import { categoryLabels, type Category, type ProductWithUsage } from "./types";
import { ProductDialog } from "./ProductDialog";
import { ProductUsageDialog } from "./ProductUsageDialog";
import { AdjustProductStockPopover } from "./AdjustProductStockPopover";
import { ArchivedProductsDialog } from "./ArchivedProductsDialog";
import { exportProductsToTodoist, openNewPackage } from "./server";
import { toaster } from "@/components/ui/toaster-store";
import { ProductUsageStats } from "./ProductUsageStats";
import { getEstimatedNextOpeningDate, getNextOpeningBadgeColor } from "./utils";
import { PageHeader } from "@/components/PageHeader";

type SortKey = "name" | "brand" | "stock" | "nextOpening";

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
  { key: "brand", label: "Brand" },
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
  const userContext = useContext(UserContext);
  const user = userContext?.user;
  const canExport = isAllowedUser(user);
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [isExporting, setIsExporting] = useState(false);
  const [openingProductId, setOpeningProductId] = useState<string | null>(null);
  const [confirmingProductId, setConfirmingProductId] = useState<string | null>(
    null,
  );
  const [sortBy, setSortBy] = useState<{
    by: SortKey;
    direction: "asc" | "desc";
  }>({ by: "nextOpening", direction: "asc" });

  const onExportToTodoist = async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastDay = new Date(today);
    lastDay.setDate(today.getDate() + 14);
    lastDay.setHours(23, 59, 59, 999);

    const productIds = products
      .filter((product) => {
        if (product.stock !== 0) return false;
        console.log("-----");
        console.log(product.name);
        const nextOpening = getEstimatedNextOpeningDate(product.product_usage);
        console.log(nextOpening);
        return (
          nextOpening !== null &&
          nextOpening !== "ERROR" &&
          nextOpening <= lastDay
        );
      })
      .map((product) => product.id);

    if (productIds.length === 0) {
      toaster.create({
        title: "No products to export.",
        description:
          "Products must be out of stock with an estimated opening in the next 14 days.",
        type: "info",
      });
      return;
    }

    setIsExporting(true);
    try {
      const result = await exportProductsToTodoist(productIds).catch(
        () => "ERROR" as const,
      );
      if (result === "ERROR") {
        toaster.create({
          title: "Couldn't export products to Todoist. Please try again later.",
          type: "error",
        });
        return;
      }

      const hasFailures = !result.success || result.failed.length > 0;
      toaster.create({
        title: hasFailures
          ? "Todoist export encountered errors."
          : "Todoist export complete.",
        description: [
          `${result.created} created, ${result.skipped} skipped.`,
          result.failed.length > 0
            ? `Failed: ${result.failed.map((product) => product.name).join(", ")}.`
            : "",
        ]
          .filter(Boolean)
          .join(" "),
        type: hasFailures ? "error" : "success",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const onOpenNewPackage = async (productId: string) => {
    setOpeningProductId(productId);
    try {
      const result = await openNewPackage(productId).catch(
        () => "ERROR" as const,
      );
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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter(
    (product) =>
      (selectedCategory === "ALL" || product.category === selectedCategory) &&
      (product.name.toLowerCase().includes(normalizedQuery) ||
        product.brand?.toLowerCase().includes(normalizedQuery)),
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
    } else if (sortBy.by === "brand") {
      if (!a.brand && !b.brand) return nameComparison;
      if (!a.brand) return 1;
      if (!b.brand) return -1;
      comparison = a.brand.localeCompare(b.brand, "nb", {
        sensitivity: "base",
      });
    } else {
      comparison = sortBy.by === "stock" ? a.stock - b.stock : nameComparison;
    }

    return comparison
      ? comparison * (sortBy.direction === "asc" ? 1 : -1)
      : nameComparison;
  });

  const endElement = searchQuery ? (
    <CloseButton
      size="xs"
      onClick={() => {
        setSearchQuery("");
        inputRef.current?.focus();
      }}
      me="-2"
    />
  ) : undefined;

  return (
    <Box>
      <PageHeader
        title="Products"
        actions={
          <HStack gap="3" w={{ base: "full", md: "auto" }} wrap="wrap">
            <InputGroup
              startElement={<LuSearch aria-hidden="true" />}
              flex={{ base: "1 1 100%", md: "1" }}
              minW="0"
              endElement={endElement}
            >
              <Input
                ref={inputRef}
                type="search"
                aria-label="Search products"
                placeholder="Search products..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.currentTarget.value)}
              />
            </InputGroup>
            <ArchivedProductsDialog refreshProducts={refreshProducts} />
            {canExport && (
              <IconButton
                aria-label="Export out-of-stock products needed in the next 14 days to Todoist"
                title="Export out-of-stock products needed in the next 14 days to Todoist"
                variant="outline"
                loading={isExporting}
                disabled={isExporting}
                onClick={onExportToTodoist}
              >
                <LuUpload aria-hidden="true" />
              </IconButton>
            )}
            <ProductDialog refreshProducts={refreshProducts} />
          </HStack>
        }
      />
      {products.length === 0 ? (
        <Text role="status" color="fg.muted">
          No products yet.
        </Text>
      ) : (
        <>
          <SegmentGroup.Root
            aria-label="Filter products by category"
            value={selectedCategory}
            onValueChange={({ value }) => {
              if (value !== null) setSelectedCategory(value);
            }}
            flexWrap="wrap"
            minW="0"
            maxW="full"
            width={{ base: "full", md: "auto" }}
            marginBottom="4"
          >
            <SegmentGroup.Indicator />
            <SegmentGroup.Items
              items={[
                { value: "ALL", label: "All" },
                ...Object.entries(categoryLabels).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
          </SegmentGroup.Root>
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
            <HStack role="status" gap="3" wrap="wrap" marginBottom="4">
              <Text color="fg.muted">
                No products match your search and category filters.
              </Text>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("ALL");
                }}
              >
                Clear filters
              </Button>
            </HStack>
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
                  backgroundColor="bg.panel"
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
                      outlineColor: "colorPalette.400",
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
                        color="colorPalette.500"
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
                        <HStack
                          as="span"
                          align="baseline"
                          gap="2"
                          minW="0"
                          w="full"
                        >
                          <Heading
                            as="span"
                            role="heading"
                            aria-level={2}
                            size="lg"
                            minW="0"
                            overflowWrap="anywhere"
                          >
                            {product.name}
                          </Heading>
                          {product.brand && (
                            <Text
                              as="span"
                              color="fg.muted"
                              fontSize="sm"
                              flexShrink="0"
                              maxW="40%"
                              truncate
                              title={product.brand}
                            >
                              {`•  `}
                              {product.brand}
                            </Text>
                          )}
                        </HStack>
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
