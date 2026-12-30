/** The server's own explanation of a failed request, or `fallback` when it gave none. */
export function errorText(err, fallback = "Please check your connection and try again.") {
  const error = err?.response?.data?.error;
  const text = typeof error === "object" ? error?.message : error;
  return text || fallback;
}
