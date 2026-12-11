// apiClient resolves with the backend ApiResponse envelope ({ success, message, data, errors }).
// These helpers turn it into plain data and raise an Error when the backend reports a failure.

export function unwrap(res, fallbackMessage = "Request failed.") {
  if (res?.success === false) {
    let detail = "";
    if (Array.isArray(res.errors)) {
      detail = res.errors.filter(Boolean).join(" • ");
    } else if (res.errors && typeof res.errors === "object") {
      detail = Object.values(res.errors).flat().filter(Boolean).join(" • ");
    }
    const isGeneric = !res.message || /^one or more validation errors occurred\.?$/i.test(String(res.message).trim());
    throw new Error((isGeneric && detail) ? detail : (res.message || detail || fallbackMessage));
  }
  return res?.data ?? null;
}

export function unwrapRequired(res, fallbackMessage = "The server returned an empty response.") {
  const data = unwrap(res, fallbackMessage);
  if (data == null) throw new Error(res?.message || fallbackMessage);
  return data;
}

// Paged endpoints answer with { items, totalCount, ... } while others answer with a bare array.
export function toList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

export function enc(value) {
  return encodeURIComponent(value);
}
