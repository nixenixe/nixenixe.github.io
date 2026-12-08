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
  todoist_task_id: string | null;
  todoist_exported_at: string | null;
  brand: string | null;
};

export type ProductWithUsage = Product & {
  product_usage: ProductUsage[];
};

export type Category =
  | "HAIR"
  | "SKIN"
  | "BODY"
  | "MAKEUP"
  | "FRAGRANCE"
  | "ESSENTIALS";

export const categoryLabels: Record<Category, string> = {
  HAIR: "Hair",
  SKIN: "Skin",
  BODY: "Body",
  MAKEUP: "Makeup",
  FRAGRANCE: "Fragrance",
  ESSENTIALS: "Essentials",
};

export type TodoistProductExportResult = {
  success: boolean;
  created: number;
  skipped: number;
  failed: {
    productId: string;
    name: string;
  }[];
};

export type ProductUsageInput = {
  opened_at: string;
  finished_at: string | null;
};
