"use client";

import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (isFirebaseClientConfigured()) {
    try {
      const auth = getFirebaseAuth();
      const user = auth.currentUser;
      if (user) {
        const tokenResult = await user.getIdTokenResult();
        if (tokenResult.claims.role !== "guest") {
          headers.set("Authorization", `Bearer ${tokenResult.token}`);
        }
      }
    } catch {
      // Proceed without Bearer token (Guest uses HTTP-only cookie)
    }
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Permintaan gagal (${res.status}).`
    );
  }
  return data as T;
}
