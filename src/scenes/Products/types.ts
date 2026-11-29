export type ProductUsage = {
  id: string;
  product_id: string;
  opened_at: string;
  finished_at: string | null;
};

export type Product = {
  id: string;
  user_id: string;
  name: string;
  category: Category;
  stock: number;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductWithUsage = Product & {
  product_usage: ProductUsage[];
};

export type Category = "HAIR" | "SKIN" | "BODY" | "MAKEUP" | "FRAGRANCE" | "ESSENTIALS";

export const categoryLabels: Record<Category, string> = {
  HAIR: "Hair",
  SKIN: "Skin",
  BODY: "Body",
  MAKEUP: "Makeup",
  FRAGRANCE: "Fragrance",
  ESSENTIALS: "Essentials",
};