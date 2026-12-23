import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NETWORK_MESSAGE } from "@/api/client";
import { contact, deal, openPage, organization, organizationDetail, Refusal } from "@/test/contactsOrgs";
import { dealDeleteText, organizationDeleteText } from "./deleteText";

afterEach(() => vi.unstubAllGlobals());

const fernbank = organization({
  id: 2,
  name: "Fernbank Clinics",
  website: null,
  industry: "Health",
  contact_count: 0,
  deal_count: 0,
  open_deal_count: 0,
});

function lists() {
  return { "GET /organizations": [organization(), fernbank], "GET /contacts": [contact()] };
}

describe("the organizations table", () => {
  test("lists organizations, with the website as a link that opens safely", async () => {
    openPage("/organizations", lists());
    expect(await screen.findByRole("link", { name: "Fernbank Clinics" })).toHaveAttribute("href", "/organizations/2");
    const website = screen.getByRole("link", { name: "harborlane.example" });
    expect(website).toHaveAttribute("href", "https://harborlane.example/");
    expect(website).toHaveAttribute("rel", "noopener noreferrer");
    expect(document.title).toBe("Organizations · Accountable");
  });

  test("a website that isn't http or https shows as text, not a link", async () => {
    openPage("/organizations", { "GET /organizations": [organization({ website: "javascript:alert(1)" })] });
    expect(await screen.findByText("javascript:alert(1)")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "javascript:alert(1)" })).not.toBeInTheDocument();
  });

  test("sorting by contacts orders the rows by number", async () => {
    const { user } = openPage("/organizations", lists());
    await user.click(await screen.findByRole("button", { name: "Contacts" }));
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Fernbank Clinics");
    await user.click(screen.getByRole("button", { name: "Contacts" }));
    expect(screen.getAllByRole("row")[1]).toHaveTextContent("Harbor Lane Freight");
  });

  test("shows an error with Try again that loads the list", async () => {
    const { user, replies } = openPage("/organizations", { "GET /organizations": "offline" });
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_MESSAGE);
    Object.assign(replies, lists());
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Harbor Lane Freight" })).toBeInTheDocument();
  });

  test("deleting says what's kept, and asks the server once confirmed", async () => {
    const { user, sent } = openPage("/organizations", { ...lists(), "DELETE /organizations/1": null });
    await user.click(await screen.findByRole("button", { name: "Delete Harbor Lane Freight" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Harbor Lane Freight?" });
    expect(dialog).toHaveTextContent("Its 1 contact and 2 deals will be kept, without an organization.");
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));
    expect(await screen.findByText("Organization deleted")).toBeInTheDocument();
    expect(sent).toEqual([{ method: "DELETE", path: "/organizations/1", body: undefined }]);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

describe("the organization form", () => {
  test("?add=1 opens it, and closing it doesn't open it again", async () => {
    const { user } = openPage("/organizations?add=1", { "GET /organizations": [] });
    const dialog = await screen.findByRole("dialog", { name: "Add organization" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByText("Your organizations go here.")).toBeInTheDocument();
  });

  test("adds an organization, with empty fields sent as null", async () => {
    const { user, sent } = openPage("/organizations", { ...lists(), "POST /organizations": organizationDetail() });
    await user.click(await screen.findByRole("button", { name: "Add organization" }));
    const dialog = screen.getByRole("dialog", { name: "Add organization" });
    await user.type(within(dialog).getByLabelText(/^Name/), "Juniper Foods");
    await user.type(within(dialog).getByLabelText("Industry"), "Food");
    await user.click(within(dialog).getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("Organization added")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/organizations",
        body: { name: "Juniper Foods", website: null, industry: "Food", notes: null },
      },
    ]);
  });

  test("editing sends only what changed", async () => {
    const { user, sent } = openPage("/organizations", {
      ...lists(),
      "PATCH /organizations/2": organizationDetail(fernbank),
    });
    await user.click(await screen.findByRole("button", { name: "Edit Fernbank Clinics" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Fernbank Clinics" });
    expect(within(dialog).getByLabelText("Industry")).toHaveValue("Health");
    await user.type(within(dialog).getByLabelText("Website"), "fernbank.example");
    await user.clear(within(dialog).getByLabelText("Industry"));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Organization saved")).toBeInTheDocument();
    expect(sent).toEqual([
      { method: "PATCH", path: "/organizations/2", body: { website: "fernbank.example", industry: null } },
    ]);
  });

  test("a refused form keeps what was typed, and opening it again starts clean", async () => {
    const { user } = openPage("/organizations", {
      ...lists(),
      "POST /organizations": new Refusal(409, "The database is busy. Try again."),
    });
    await user.click(await screen.findByRole("button", { name: "Add organization" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/^Name/), "Juniper Foods");
    await user.click(within(dialog).getByRole("button", { name: "Add organization" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("The database is busy. Try again.");
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Juniper Foods");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    const again = screen.getByRole("dialog");
    expect(within(again).getByLabelText(/^Name/)).toHaveValue("");
    expect(within(again).queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("an organization's page", () => {
  const page = (extra = {}) => ({ ...lists(), "GET /organizations/1": organizationDetail(), ...extra });

  test("shows its notes, contacts and deals", async () => {
    openPage(
      "/organizations/1",
      page({ "GET /organizations/1": organizationDetail({ notes: "Prefers calls in the morning" }) }),
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Harbor Lane Freight" })).toBeInTheDocument();
    expect(screen.getByText("Prefers calls in the morning")).toBeInTheDocument();
    const contacts = screen.getByRole("region", { name: "Contacts" });
    expect(contacts).toHaveTextContent("1 person at Harbor Lane Freight");
    expect(contacts).toHaveTextContent("Operations lead · dana@harborlane.example");
    expect(within(contacts).getByRole("link", { name: "Dana Whitfield" })).toHaveAttribute("href", "/contacts/5");
    const deals = screen.getByRole("region", { name: "Deals" });
    expect(deals).toHaveTextContent("1 deal with Harbor Lane Freight");
    expect(deals).toHaveTextContent("$48,000");
    expect(within(deals).getByText("Late")).toBeInTheDocument();
  });

  test("one with nothing filled in says so", async () => {
    openPage("/organizations/2", {
      ...lists(),
      "GET /organizations/2": organizationDetail({ ...fernbank, industry: null, contacts: [], deals: [] }),
    });
    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.getAllByText("Not set")).toHaveLength(2);
    expect(screen.queryByRole("heading", { name: "Notes" })).not.toBeInTheDocument();
  });

  test("a contact with no details, and a deal that isn't late", async () => {
    openPage(
      "/organizations/1",
      page({
        "GET /organizations/1": organizationDetail({
          contacts: [contact({ job_title: null, email: null })],
          deals: [deal({ is_late: false })],
        }),
      }),
    );
    expect(await screen.findByText("No details")).toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });

  test.each(["Add contact", "Add deal"])("%s starts with this organization chosen", async (name) => {
    const { user } = openPage("/organizations/1", page());
    await user.click(await screen.findByRole("button", { name }));
    const dialog = screen.getByRole("dialog", { name });
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: /Organization/ })).toHaveTextContent("Harbor Lane Freight"),
    );
  });

  test("Edit organization opens the form with its values", async () => {
    const { user } = openPage("/organizations/1", page());
    await user.click(await screen.findByRole("button", { name: "Edit organization" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Harbor Lane Freight" });
    expect(within(dialog).getByLabelText("Website")).toHaveValue("https://harborlane.example/");
  });

  test("deleting goes back to the list", async () => {
    const { user, sent } = openPage("/organizations/1", page({ "DELETE /organizations/1": null }));
    await user.click(await screen.findByRole("button", { name: "Delete organization" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete organization" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Organizations" })).toBeInTheDocument();
    expect(sent).toEqual([{ method: "DELETE", path: "/organizations/1", body: undefined }]);
  });

  test("one that doesn't exist says so, with a way back", async () => {
    openPage("/organizations/99", lists());
    expect(await screen.findByText("That organization wasn't found.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to organizations" })).toHaveAttribute("href", "/organizations");
  });
});

test("the delete text names only what's linked", () => {
  expect(organizationDeleteText(fernbank)).toBe("It has no contacts or deals. This can't be undone.");
  expect(organizationDeleteText({ ...fernbank, deal_count: 1 })).toBe(
    "Its 1 deal will be kept, without an organization.",
  );
  expect(dealDeleteText(deal())).toBe("Its stage history will be deleted too. This can't be undone.");
  expect(dealDeleteText(deal({ stage: "won", activity_count: 2 }))).toBe(
    "Its 2 activities and its stage history will be deleted too. Its revenue will no longer count on the dashboard. This can't be undone.",
  );
});
