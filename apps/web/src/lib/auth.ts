import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: "pkce",
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;
export async function signIn(provider: "google" | "apple" = "google") {
  if (!supabase)
    throw new Error(
      "Cloud sign-in is not connected. Your local workspace is still available.",
    );
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin },
  });
  if (error) throw error;
}
export async function cloudStatus() {
  try {
    const res = await fetch(
      `${import.meta.env.VITE_API_BASE_URL ?? ""}/api/status`,
      { signal: AbortSignal.timeout(2500) },
    );
    if (!res.ok) return null;
    return (await res.json()) as { ai: boolean; live: boolean; auth: boolean; whiteboard?: boolean; localTutorPreview?: boolean; kiro?:Record<string,boolean|string> };
  } catch {
    return null;
  }
}
