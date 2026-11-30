import { Box, Combobox, HStack, VStack, createListCollection } from "@chakra-ui/react";
import { useRef, useState } from "react";
import { LuChevronDown } from "react-icons/lu";
import { IngredientActionsPopover } from "./IngredientActionsPopover";
import type { Ingredient } from "./types";

interface IngredientComboboxProps {
  ingredients: Ingredient[];
  selectedIds: string[];
  selectedValue?: string;
  disabled: boolean;
  onSelect: (ingredient: Ingredient) => void;
  onCreate: (name: string) => Promise<boolean>;
  onUpdated: (ingredient: Ingredient) => void;
  onDeleted: (id: string) => void;
  onBusyChange: (busy: boolean) => void;
}

export const IngredientCombobox = ({
  ingredients,
  selectedIds,
  selectedValue,
  disabled,
  onSelect,
  onCreate,
  onUpdated,
  onDeleted,
  onBusyChange,
}: IngredientComboboxProps) => {
  const [inputValue, setInputValue] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const selectedIngredient = ingredients.find((ingredient) => ingredient.id === selectedValue);
  const name = (inputValue ?? "").trim();
  const query = name.toLocaleLowerCase();
  const items = ingredients
    .filter((ingredient) =>
      !selectedIds.includes(ingredient.id) &&
      ingredient.name.toLocaleLowerCase().includes(query),
    )
    .map((ingredient) => ({
      value: ingredient.id,
      label: ingredient.name,
      ingredient,
    }));
  const canCreate = name.length > 0 &&
    !ingredients.some((ingredient) => ingredient.name.toLocaleLowerCase() === query);
  const createValue = "create-ingredient";
  const collection = createListCollection({
    items: [
      ...items,
      ...(canCreate ? [{ value: createValue, label: `Create "${name}"`, ingredient: null }] : []),
    ],
  });

  return (
    <Combobox.Root
      collection={collection}
      composite={false}
      value={selectedValue ? [selectedValue] : []}
      inputValue={inputValue ?? selectedIngredient?.name ?? ""}
      disabled={disabled}
      readOnly={activeAction !== null}
      open={open || activeAction !== null}
      onOpenChange={({ open }) => {
        if (activeAction === null) setOpen(open);
      }}
      onInteractOutside={(event) => {
        if (activeAction !== null) event.preventDefault();
      }}
      selectionBehavior="preserve"
      openOnClick
      onInputValueChange={({ inputValue, reason }) => {
        if (reason === "input-change") setInputValue(inputValue);
      }}
      onValueChange={async ({ value }) => {
        if (disabled || activeAction !== null) return;
        const selected = collection.find(value[0]);
        if (!selected) return;
        if (selected.ingredient) {
          onSelect(selected.ingredient);
          setInputValue(null);
        } else if (await onCreate(name)) {
          setInputValue(null);
        }
      }}
      positioning={{ strategy: "fixed", hideWhenDetached: true }}
    >
      <Combobox.Label>Ingredients</Combobox.Label>
      <Combobox.Control>
        <Combobox.Input placeholder="Search or create an ingredient" />
        <Combobox.IndicatorGroup>
          <Combobox.Trigger>
            <LuChevronDown aria-hidden="true" />
          </Combobox.Trigger>
        </Combobox.IndicatorGroup>
      </Combobox.Control>
      <Combobox.Positioner>
        <Combobox.Content>
          <Combobox.Empty>No available ingredients. Type a name to create one.</Combobox.Empty>
          <HStack gap="1" align="stretch">
            <Combobox.List flex="1" minW="0">
              {collection.items.map((item) => (
                <Combobox.Item key={item.value} item={item} height="10">
                  <Combobox.ItemText truncate title={item.label}>{item.label}</Combobox.ItemText>
                  <Combobox.ItemIndicator />
                </Combobox.Item>
              ))}
            </Combobox.List>
            <VStack gap="0" flexShrink="0">
              {collection.items.map((item) => (
                <Box key={item.value} height="10" display="flex" alignItems="center">
                  {item.ingredient && (
                    <IngredientActionsPopover
                      ingredient={item.ingredient}
                      disabled={disabled}
                      activeAction={activeAction}
                      onActionChange={setActiveAction}
                      onUpdated={onUpdated}
                      onDeleted={onDeleted}
                      onBusyChange={onBusyChange}
                      portalRef={portalRef}
                    />
                  )}
                </Box>
              ))}
            </VStack>
          </HStack>
        </Combobox.Content>
      </Combobox.Positioner>
      <Box ref={portalRef} />
    </Combobox.Root>
  );
};
