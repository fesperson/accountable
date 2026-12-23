import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { currentMode, switchMode } from "@/lib/theme";

/** The button in the top bar that switches between light and dark mode (M1). Its icon and name say what it will do. */
export function ThemeToggle() {
  // The mode itself lives on <html>. This copy makes React draw the button again when it changes.
  const [mode, setMode] = useState(currentMode);
  const label = mode === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const Icon = mode === "dark" ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={() => setMode(switchMode())}
      aria-label={label}
      title={label}
      className="-mr-2 ml-5 grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg text-mist hover:text-white"
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden />
    </button>
  );
}
