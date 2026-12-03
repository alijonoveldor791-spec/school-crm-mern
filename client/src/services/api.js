// Vite exposes only VITE_* values. Never place backend secrets here.
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "/api/v1"
).replace(/\/+$/, "");
export function apiUrl(path) {
  return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
}
export async function api(path, data, method = "POST", key) {
  const response = await fetch(apiUrl(path), {
    method: data === undefined ? "GET" : method,
    credentials: "include",
    headers: {
      ...(data === undefined ? {} : { "Content-Type": "application/json" }),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json"))
    throw Error(
      "API javobi noto‘g‘ri. Backend manzili va holatini tekshiring.",
    );
  const body = await response.json();
  if (!response.ok)
    throw Error(body.error || body.message || "So‘rov bajarilmadi");
  return body;
}
