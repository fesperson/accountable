import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithApp } from "@/test/contactsOrgs";
import { NotFoundPage } from "./NotFoundPage";

test("an address that doesn't exist says so, with a way to the dashboard", () => {
  renderWithApp(<NotFoundPage />);
  expect(screen.getByRole("heading", { level: 1, name: "Not found" })).toBeInTheDocument();
  expect(screen.getByText("That page wasn't found.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});
