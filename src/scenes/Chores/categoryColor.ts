const categoryPalette = [
  "#F4A6A6",
  "#F7D774",
  "#91D69D",
  "#82D6E4",
  "#A2AEF4",
  "#E6A4D9",
  "#EEB37E",
  "#B5C4CD",
  "#C9D888",
  "#79BFAE",
  "#C5A3ED",
  "#BA9B91",
];

export function getCategoryColors(categories: readonly { id: string }[]) {
  const ids = categories.map(({ id }) => id).sort();
  return new Map(ids.map((id, index) => [id, categoryPalette[index % categoryPalette.length]]));
}
