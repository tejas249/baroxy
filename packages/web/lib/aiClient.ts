// Small browser helper for /api/ai so every component handles errors the same way.
export async function aiStatus(): Promise<boolean> {
  try {
    const res = await fetch("/api/ai");
    return res.ok && (await res.json()).enabled === true;
  } catch {
    return false;
  }
}

export async function callAi<T>(payload: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 429) {
      const wait = res.headers.get("Retry-After");
      throw new Error(wait ? `Too many requests. Try again in ${wait}s.` : "Too many requests. Please wait a moment.");
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}
