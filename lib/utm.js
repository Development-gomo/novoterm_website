const UTM_STORAGE_PREFIX = "novoterm_";

export function isUtmField(name) {
  return typeof name === "string" && name.startsWith("utm_");
}

// Reads a UTM value from the current URL, falling back to the value captured
// earlier in the session (so it survives navigation to another page).
export function getUtmValue(name) {
  if (typeof window === "undefined") return "";
  const fromUrl = new URLSearchParams(window.location.search).get(name);
  if (fromUrl) return fromUrl;
  try {
    return window.sessionStorage.getItem(UTM_STORAGE_PREFIX + name) || "";
  } catch {
    return "";
  }
}

// Stores any utm_* params from the current URL for the rest of the session.
export function captureUtmParams() {
  if (typeof window === "undefined") return;
  try {
    new URLSearchParams(window.location.search).forEach((value, key) => {
      if (isUtmField(key) && value) window.sessionStorage.setItem(UTM_STORAGE_PREFIX + key, value);
    });
  } catch {
    // sessionStorage unavailable (private mode etc.) — URL lookup still works.
  }
}
