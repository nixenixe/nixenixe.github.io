import { supabase } from "@/supabaseClient";
import type { Dashboard } from "./types";
import type { FetchResultWithData } from "@/types";

export function formatDateForApi(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}
export async function getDashboard(
  restockThreshold = 14,
): Promise<FetchResultWithData<Dashboard>> {
  const { data, error } = await supabase.rpc("get_dashboard", {
    p_today: formatDateForApi(),
    p_restock_threshold: restockThreshold,
  });

  if (error) return "ERROR";

  return data as Dashboard;
}
