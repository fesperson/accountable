import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { RecordPicker, type PickerOption } from "./RecordPicker";

function Harness({ options, firstGroup }: { options: PickerOption[]; firstGroup?: string }) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <>
      <RecordPicker
        id="pick"
        value={value}
        onChange={setValue}
        options={options}
        placeholder="Choose an organization"
        noun="organization"
        firstGroup={firstGroup}
        otherGroup="Others"
      />
      <output data-testid="value">{String(value)}</output>
    </>
  );
}

const orgs: PickerOption[] = [
  { id: 1, name: "Harbor Lane Freight" },
  { id: 2, name: "Fernbank Clinics" },
  { id: 3, name: "Larkspur Hotels" },
];

test("typing narrows the list, and choosing sets the value", async () => {
  const user = userEvent.setup();
  render(<Harness options={orgs} />);
  await user.click(screen.getByRole("combobox"));
  expect(screen.getAllByRole("option")).toHaveLength(3);
  await user.type(screen.getByPlaceholderText("Type to find an organization"), "lark");
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Larkspur Hotels"]);
  await user.click(screen.getByRole("option", { name: "Larkspur Hotels" }));
  expect(screen.getByTestId("value")).toHaveTextContent("3");
  expect(screen.getByRole("combobox")).toHaveTextContent("Larkspur Hotels");
});

test("for a deal, the chosen organization's contacts come first", async () => {
  const user = userEvent.setup();
  const contacts: PickerOption[] = [
    { id: 10, name: "Aisha Mensah", detail: "Fernbank Clinics" },
    { id: 11, name: "Zoe Hart", detail: "Harbor Lane Freight", first: true },
    { id: 12, name: "Ben Ortega", detail: "Larkspur Hotels" },
  ];
  render(<Harness options={contacts} firstGroup="At Harbor Lane Freight" />);
  await user.click(screen.getByRole("combobox"));
  const options = screen.getAllByRole("option");
  expect(options[0]).toHaveTextContent("Zoe Hart");
  const group = screen.getByRole("group", { name: "At Harbor Lane Freight" });
  expect(within(group).getAllByRole("option")).toHaveLength(1);
});
