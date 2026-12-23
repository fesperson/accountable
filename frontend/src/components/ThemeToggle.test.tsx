import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test } from "vitest";
import { currentMode } from "@/lib/theme";
import { ThemeToggle } from "./ThemeToggle";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

/** The button by the name a screen reader gives it, after checking that its tooltip says the same. */
const button = (name: string) => {
  const found = screen.getByRole("button", { name });
  expect(found).toHaveAttribute("title", name);
  return found;
};

test("the icon, name and tooltip say what the button will do", async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />);
  expect(button("Switch to dark mode").querySelector(".lucide-moon")).toBeInTheDocument();

  await user.click(button("Switch to dark mode"));
  expect(currentMode()).toBe("dark");
  expect(button("Switch to light mode").querySelector(".lucide-sun")).toBeInTheDocument();

  await user.click(button("Switch to light mode"));
  expect(currentMode()).toBe("light");
  expect(button("Switch to dark mode")).toBeInTheDocument();
});

test("it shows the sun when the page opened in dark mode", () => {
  document.documentElement.dataset.theme = "dark";
  render(<ThemeToggle />);
  expect(button("Switch to light mode")).toBeInTheDocument();
});

test("it works from the keyboard, and keeps the focus", async () => {
  const user = userEvent.setup();
  render(<ThemeToggle />);
  await user.tab();
  expect(button("Switch to dark mode")).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(currentMode()).toBe("dark");
  expect(button("Switch to light mode")).toHaveFocus();
  await user.keyboard(" ");
  expect(currentMode()).toBe("light");
});
