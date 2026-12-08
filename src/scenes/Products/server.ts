import type { FetchResult, FetchResultWithData } from "@/types";
import {
  type Category,
  type Product,
  type ProductUsageInput,
  type ProductWithUsage,
  type TodoistProductExportResult,
} from "./types";
import { supabase } from "@/supabaseClient";

export async function getProducts(): Promise<
  FetchResultWithData<ProductWithUsage[]>
> {
  const { data, error } = await supabase
    .from("products")
    .select("*, product_usage(*)")
    .eq("archived", false)
    .order("name", { ascending: true });

  if (error) {
    return "ERROR";
  }

  return data;
}

export async function createProduct(values: {
  name: string;
  brand: string | null;
  category: Category;
  stock: number;
}): Promise<FetchResultWithData<Product>> {
  const { data, error } = await supabase
    .from("products")
    .insert(values)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data;
}

export async function openNewPackage(
  productId: string,
  openedAt?: string,
): Promise<FetchResult> {
  const { error } = await supabase.rpc("open_new_package", {
    p_product_id: productId,
    ...(openedAt ? { p_opened_at: openedAt } : {}),
  });

  if (error) {
    return "ERROR";
  }
  return "SUCCESS";
}

export async function addProductStock(
  productId: string,
  amount: number,
): Promise<FetchResult> {
  const { error } = await supabase.rpc("add_product_stock", {
    p_product_id: productId,
    p_amount: amount,
  });

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function updateProduct(
  id: string,
  values: {
    name: string;
    brand: string | null;
    category: Category;
    stock: number;
  },
): Promise<FetchResultWithData<Product>> {
  const { data, error } = await supabase
    .from("products")
    .update({
      ...values,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return data;
}

export async function archiveProduct(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("products")
    .update({
      archived: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function deleteProduct(id: string): Promise<FetchResult> {
  const { error } = await supabase.from("products").delete().eq("id", id);

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function deleteProductUsage(
  usageId: string,
): Promise<FetchResult> {
  const { error } = await supabase.rpc("delete_product_usage", {
    p_usage_id: usageId,
  });

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function adjustProductStock(
  productId: string,
  amount: number,
): Promise<FetchResult> {
  const { error } = await supabase.rpc("adjust_product_stock", {
    p_product_id: productId,
    p_amount: amount,
  });

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function getArchivedProducts(): Promise<
  FetchResultWithData<ProductWithUsage[]>
> {
  const { data, error } = await supabase
    .from("products")
    .select("*, product_usage(*)")
    .eq("archived", true)
    .order("name", { ascending: true });

  if (error) {
    return "ERROR";
  }

  return data as ProductWithUsage[];
}

export async function unarchiveProduct(id: string): Promise<FetchResult> {
  const { error } = await supabase
    .from("products")
    .update({
      archived: false,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function exportProductsToTodoist(
  productIds: string[],
): Promise<FetchResultWithData<TodoistProductExportResult>> {
  const { data, error } =
    await supabase.functions.invoke<TodoistProductExportResult>(
      "export-products",
      {
        body: {
          product_ids: productIds,
        },
      },
    );

  if (error) return "ERROR";

  if (!data) {
    return "ERROR";
  }

  return data;
}

export async function finishPackage(
  usageId: string,
  finishedAt: string,
): Promise<FetchResult> {
  const { error } = await supabase
    .from("product_usage")
    .update({
      finished_at: finishedAt,
    })
    .eq("id", usageId)
    .is("finished_at", null)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}

export async function updateProductUsage(
  id: string,
  values: ProductUsageInput,
): Promise<FetchResult> {
  const { error } = await supabase
    .from("product_usage")
    .update({
      opened_at: values.opened_at,
      finished_at: values.finished_at,
    })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return "ERROR";
  }

  return "SUCCESS";
}
