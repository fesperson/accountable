import { useState } from "react";
import { useForm } from "react-hook-form";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ApiError } from "@/api/client";
import { RecordDialog, showServerErrors } from "./RecordDialog";
import { Field, described } from "./ui/field";
import { Input } from "./ui/input";

interface Values {
  name: string;
  email: string;
}

function ContactForm({ save }: { save: (v: Values) => Promise<void> }) {
  const [open, setOpen] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({ defaultValues: { name: "", email: "" } });
  const submit = handleSubmit(async (values) => {
    try {
      await save(values);
    } catch (e) {
      setFormError(showServerErrors(e, setError, ["name", "email"]));
    }
  });
  return (
    <RecordDialog open={open} onOpenChange={setOpen} title="Add contact" onSubmit={submit} error={formError}>
      <Field id="name" label="Name" required error={formState.errors.name?.message}>
        <Input {...described("name", formState.errors.name?.message)} {...register("name")} />
      </Field>
      <Field id="email" label="Email" error={formState.errors.email?.message}>
        <Input {...described("email", formState.errors.email?.message)} {...register("email")} />
      </Field>
    </RecordDialog>
  );
}

test("required fields are marked", () => {
  render(<ContactForm save={vi.fn()} />);
  expect(screen.getByRole("textbox", { name: /^Name.*required/ })).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toBeInTheDocument();
  expect(screen.getByText(/are required/)).toBeInTheDocument();
});

test("the server's message shows beside its field, and nothing typed is lost", async () => {
  const save = vi
    .fn()
    .mockRejectedValue(new ApiError("Check the highlighted fields.", 422, { email: "Enter a valid email address." }));
  render(<ContactForm save={save} />);
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: /^Name.*required/ }), "Dana Whitfield");
  await user.type(screen.getByLabelText("Email"), "dana@");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const email = screen.getByLabelText("Email");
  expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
  expect(email).toHaveAttribute("aria-invalid", "true");
  expect(email).toHaveAccessibleDescription("Enter a valid email address.");
  expect(screen.getByRole("textbox", { name: /^Name.*required/ })).toHaveValue("Dana Whitfield");
  expect(email).toHaveValue("dana@");
  // every message found its field, so there's no message at the top
  expect(screen.queryByText("Check the highlighted fields.")).not.toBeInTheDocument();
});

test("a message without a field shows at the top", async () => {
  const save = vi.fn().mockRejectedValue(new ApiError("Accountable's server can't be reached.", 0, {}, true));
  render(<ContactForm save={save} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Accountable's server can't be reached.")).toBeInTheDocument();
});
