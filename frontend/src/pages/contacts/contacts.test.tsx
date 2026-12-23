import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NETWORK_MESSAGE } from "@/api/client";
import { contact, contactDetail, deal, openPage, organization, Refusal } from "@/test/contactsOrgs";

afterEach(() => vi.unstubAllGlobals());

const lee = contact({
  id: 6,
  name: "Lee Okafor",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
  deal_count: 0,
  activity_count: 0,
});

function lists() {
  return {
    "GET /contacts": [contact(), lee],
    "GET /organizations": [organization(), organization({ id: 2, name: "Fernbank Clinics", industry: "Health" })],
  };
}

describe("the contacts table", () => {
  test("lists contacts with a link to each and to its organization", async () => {
    openPage("/contacts", lists());
    expect(await screen.findByRole("link", { name: "Dana Whitfield" })).toHaveAttribute("href", "/contacts/5");
    expect(screen.getByRole("link", { name: "Harbor Lane Freight" })).toHaveAttribute("href", "/organizations/1");
    const row = screen.getByRole("row", { name: /Lee Okafor/ });
    expect(within(row).getByText("None")).toBeInTheDocument();
    expect(within(row).getByText("Lead")).toBeInTheDocument();
    expect(document.title).toBe("Contacts · Accountable");
  });

  test.each([
    [/^Leads ?1$/, "Lee Okafor"],
    [/^Qualified ?1$/, "Dana Whitfield"],
  ])("the %s filter leaves only %s", async (button, name) => {
    const { user } = openPage("/contacts", lists());
    await user.click(await screen.findByRole("button", { name: button }));
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByRole("link", { name })).toBeInTheDocument();
  });

  test("a filter that nobody matches says so", async () => {
    const { user } = openPage("/contacts", lists());
    await user.click(await screen.findByRole("button", { name: /^Customers ?0$/ }));
    expect(screen.getByText("No contacts match in Customers.")).toBeInTheDocument();
  });

  test("sorting by status follows the order lead, qualified, customer", async () => {
    const { user } = openPage("/contacts", lists());
    await user.click(await screen.findByRole("button", { name: "Status" }));
    const [, first, second] = screen.getAllByRole("row");
    expect(first).toHaveTextContent("Lee Okafor");
    expect(second).toHaveTextContent("Dana Whitfield");
  });

  test("shows it's loading, then an error with Try again that loads the list", async () => {
    const { user, replies } = openPage("/contacts", { ...lists(), "GET /contacts": "offline" });
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(NETWORK_MESSAGE);
    Object.assign(replies, lists());
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Dana Whitfield" })).toBeInTheDocument();
  });

  test("deleting says what goes with the contact, and asks the server only once confirmed", async () => {
    const { user, sent } = openPage("/contacts", { ...lists(), "DELETE /contacts/5": null });
    await user.click(await screen.findByRole("button", { name: "Delete Dana Whitfield" }));
    const dialog = screen.getByRole("alertdialog", { name: "Delete Dana Whitfield?" });
    expect(dialog).toHaveTextContent(
      "Their 3 activities will be deleted too. Their 1 deal will be kept, without a main contact. This can't be undone.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(sent).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Delete Dana Whitfield" }));
    await user.click(screen.getByRole("button", { name: "Delete contact" }));
    expect(await screen.findByText("Contact deleted")).toBeInTheDocument();
    expect(sent).toEqual([{ method: "DELETE", path: "/contacts/5", body: undefined }]);
  });

  test("a contact with nothing linked has its own delete text", async () => {
    const { user } = openPage("/contacts", lists());
    await user.click(await screen.findByRole("button", { name: "Delete Lee Okafor" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "They have no activities to delete. This can't be undone.",
    );
  });
});

describe("the contact form", () => {
  test("adds a contact at the chosen organization, with empty fields sent as null", async () => {
    const { user, sent } = openPage("/contacts", {
      ...lists(),
      "GET /contacts": [],
      "POST /contacts": contactDetail(),
    });
    await user.click(await screen.findByRole("button", { name: "Add your first contact" }));
    const dialog = screen.getByRole("dialog", { name: "Add contact" });
    await user.type(within(dialog).getByLabelText(/^Name/), "Priya Raman");
    await user.click(within(dialog).getByRole("combobox", { name: /Organization/ }));
    await user.click(await screen.findByRole("option", { name: /Fernbank Clinics/ }));
    await user.type(within(dialog).getByLabelText("Email"), "priya@fernbank.example");
    await user.selectOptions(within(dialog).getByLabelText(/^Status/), "Customer");
    await user.click(within(dialog).getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Contact added")).toBeInTheDocument();
    expect(sent).toEqual([
      {
        method: "POST",
        path: "/contacts",
        body: {
          name: "Priya Raman",
          organization_id: 2,
          job_title: null,
          email: "priya@fernbank.example",
          phone: null,
          status: "customer",
        },
      },
    ]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("editing sends only what changed, and clearing a field sends null", async () => {
    const { user, sent } = openPage("/contacts", { ...lists(), "PATCH /contacts/5": contactDetail() });
    await user.click(await screen.findByRole("button", { name: "Edit Dana Whitfield" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Dana Whitfield" });
    await user.clear(within(dialog).getByLabelText("Phone"));
    await user.selectOptions(within(dialog).getByLabelText(/^Status/), "Customer");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Contact saved")).toBeInTheDocument();
    expect(sent).toEqual([{ method: "PATCH", path: "/contacts/5", body: { phone: null, status: "customer" } }]);
  });

  test("the server's messages show beside their fields, and the form stays open", async () => {
    const { user } = openPage("/contacts", {
      ...lists(),
      "POST /contacts": new Refusal(422, "Check the highlighted fields.", {
        name: "Enter a name.",
        organization_id: "Choose an organization.",
        email: "Enter a valid email address.",
      }),
    });
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Add contact" }));
    await waitFor(() => expect(within(dialog).getByLabelText(/^Name/)).toHaveAccessibleDescription("Enter a name."));
    expect(within(dialog).getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address.");
    expect(within(dialog).getByRole("combobox", { name: /Organization/ })).toHaveAccessibleDescription(
      "Choose an organization.",
    );
  });

  test("a contact whose organization was deleted can be edited without choosing one", async () => {
    const { user, sent } = openPage("/contacts", { ...lists(), "PATCH /contacts/6": contactDetail(lee) });
    await user.click(await screen.findByRole("button", { name: "Edit Lee Okafor" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("combobox", { name: /Organization/ })).toHaveTextContent("No organization");
    await user.type(within(dialog).getByLabelText("Job title"), "Buyer");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(sent).toEqual([{ method: "PATCH", path: "/contacts/6", body: { job_title: "Buyer" } }]));
  });

  test("with no organizations it says to add one first, with a link to do it", async () => {
    const { user } = openPage("/contacts", { "GET /contacts": [], "GET /organizations": [] });
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    const dialog = await screen.findByRole("dialog", { name: "Add an organization first" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    await user.click(await screen.findByRole("link", { name: "Add an organization" }));
    // The link lands on the organizations page with its add form already open
    expect(await screen.findByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  });
});

describe("a contact's page", () => {
  const page = (extra = {}) => ({
    ...lists(),
    "GET /contacts/5": contactDetail(),
    "GET /contacts/5/timeline": [],
    ...extra,
  });

  test("shows the contact's details, organization and deals", async () => {
    openPage("/contacts/5", page());
    expect(await screen.findByRole("heading", { level: 1, name: "Dana Whitfield" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "dana@harborlane.example" })).toHaveAttribute(
      "href",
      "mailto:dana@harborlane.example",
    );
    expect(screen.getByText("Deals Dana is the main contact for")).toBeInTheDocument();
    const row = screen.getByRole("link", { name: "Fleet tracking rollout" }).closest("li")!;
    expect(row).toHaveTextContent("$48,000");
    expect(row).toHaveTextContent("Proposal");
    expect(row).toHaveTextContent("Dec 10, 2026");
    expect(within(row).getByText("Late")).toBeInTheDocument();
    expect(document.title).toBe("Dana Whitfield · Accountable");
  });

  test("a contact with little filled in says what's missing", async () => {
    openPage("/contacts/6", {
      ...lists(),
      "GET /contacts/6": contactDetail({ ...lee, organization: null, deals: [] }),
      "GET /contacts/6/timeline": [],
    });
    expect(await screen.findByText(/This contact's organization was deleted/)).toBeInTheDocument();
    expect(screen.getAllByText("Not set")).toHaveLength(3);
    expect(screen.getByText("None yet.")).toBeInTheDocument();
  });

  test("an organization with no industry and a deal that isn't late", async () => {
    openPage(
      "/contacts/5",
      page({
        "GET /contacts/5": contactDetail({
          organization: organization({ industry: null }),
          deals: [deal({ is_late: false })],
        }),
      }),
    );
    expect(await screen.findByText("Not set")).toBeInTheDocument();
    expect(screen.queryByText("Late")).not.toBeInTheDocument();
  });

  test("Edit contact opens the form with the contact's values, and Cancel closes it", async () => {
    const { user, sent } = openPage("/contacts/5", page());
    await user.click(await screen.findByRole("button", { name: "Edit contact" }));
    const dialog = screen.getByRole("dialog", { name: "Edit Dana Whitfield" });
    expect(within(dialog).getByLabelText("Job title")).toHaveValue("Operations lead");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  test("Add deal starts with this contact and their organization chosen", async () => {
    const { user } = openPage("/contacts/5", page());
    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    const dialog = screen.getByRole("dialog", { name: "Add deal" });
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: /Main contact/ })).toHaveTextContent("Dana Whitfield"),
    );
    expect(within(dialog).getByRole("combobox", { name: /Organization/ })).toHaveTextContent("Harbor Lane Freight");
  });

  test("deleting goes back to the list", async () => {
    const { user, sent } = openPage("/contacts/5", page({ "DELETE /contacts/5": null }));
    await user.click(await screen.findByRole("button", { name: "Delete contact" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete contact" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
    expect(sent).toEqual([{ method: "DELETE", path: "/contacts/5", body: undefined }]);
  });

  test("when deleting fails, the dialog stays open and says why", async () => {
    const { user } = openPage("/contacts/5", page({ "DELETE /contacts/5": "offline" }));
    await user.click(await screen.findByRole("button", { name: "Delete contact" }));
    const dialog = screen.getByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(NETWORK_MESSAGE);
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { level: 1, name: "Dana Whitfield" })).toBeInTheDocument();
  });

  test("a contact that doesn't exist says so, with a way back", async () => {
    const { user } = openPage("/contacts/99", lists());
    expect(await screen.findByText("That contact wasn't found.")).toBeInTheDocument();
    expect(document.title).toBe("Not found · Accountable");
    await user.click(screen.getByRole("link", { name: "Go to contacts" }));
    expect(await screen.findByRole("link", { name: "Dana Whitfield" })).toBeInTheDocument();
  });

  test("when the server can't be reached, Try again loads the contact", async () => {
    const { user, replies } = openPage("/contacts/5", page({ "GET /contacts/5": "offline" }));
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("This couldn't be loaded");
    replies["GET /contacts/5"] = contactDetail();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Dana Whitfield" })).toBeInTheDocument();
  });
});
