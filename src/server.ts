import { supabase } from "./supabaseClient";
import type { FetchResultWithData, ProfileInfo } from "./types";

export async function getProfile(): Promise<FetchResultWithData<ProfileInfo>> {
  const { data, error } = await supabase.from("profiles").select("*").single();

  if (error) {
    return "ERROR";
  }

  return data;
}
