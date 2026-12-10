import { supabaseUrl, supabasePublishableKey } from "./config.js";

export const backendReady = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supabaseUrl)
  && /^sb_publishable_[A-Za-z0-9_-]+$/.test(supabasePublishableKey);

export async function backendRequest(path, { token, method = "GET", body } = {}) {
  if (!backendReady) throw new Error("Inbox setup is incomplete.");

  const headers = { apikey: supabasePublishableKey };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(new URL(path, supabaseUrl), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}
