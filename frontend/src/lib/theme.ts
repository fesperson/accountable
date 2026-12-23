export type Mode = "light" | "dark";

/** Where the browser keeps the choice. The script in index.html reads the same name. */
export const MODE_KEY = "accountable-theme";

/**
 * The mode on screen now. It's kept as `data-theme` on <html>, because index.css picks its colors from there.
 * The script in index.html sets it from the stored choice before React starts.
 */
export function currentMode(): Mode {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Switches the whole app to the other mode, remembers the choice, and returns the new mode (M1, M2). */
export function switchMode(): Mode {
  const mode = currentMode() === "dark" ? "light" : "dark";
  const root = document.documentElement;
  root.dataset.theme = mode;
  // The script in index.html may have set this on the element, which wins over index.css, so it has to change too
  root.style.colorScheme = mode;
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // The browser may block storage. The mode still changes, but only until the page is reloaded.
  }
  return mode;
}
