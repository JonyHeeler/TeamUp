import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ALL_AVATARS } from "@winkfold/avatars";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import contract from "../../../contracts/openapi.json";
import { AvatarPicker } from "./AvatarPicker";

afterEach(cleanup);

it("offers exactly the avatar IDs accepted by the account API", () => {
  expect(ALL_AVATARS.map((avatar) => avatar.id).sort()).toEqual(
    [...contract.components.schemas.AvatarId.enum].sort(),
  );
});

it("shows every bundled avatar in its pack", async () => {
  const user = userEvent.setup();
  render(<AvatarPicker value="" onChange={() => {}} />);
  const packs = within(screen.getByRole("group", { name: "头像风格" }));
  for (const pack of [
    "Bloom",
    "Doodles",
    "Blocks",
    "Profiles",
    "Stamps",
    "Pixels",
  ]) {
    const filter = packs.getByRole("button", { name: pack });
    await user.click(filter);
    expect(filter).toHaveAttribute("aria-pressed", "true");
    expect(
      screen
        .getAllByRole<HTMLInputElement>("radio")
        .map((radio) => radio.value),
    ).toEqual(
      ALL_AVATARS.filter((avatar) => avatar.pack === pack.toLowerCase()).map(
        (avatar) => avatar.id,
      ),
    );
  }
});

it("validates the required selection and preserves it while browsing packs", async () => {
  const user = userEvent.setup();

  function Form() {
    const [value, setValue] = useState("");
    return (
      <form aria-label="注册">
        <AvatarPicker value={value} onChange={setValue} required />
      </form>
    );
  }

  render(<Form />);
  const form = screen.getByRole<HTMLFormElement>("form", { name: "注册" });
  expect(form.checkValidity()).toBe(false);

  await user.click(screen.getByRole("button", { name: "Pixels" }));
  const beret = screen.getByRole("radio", { name: "Beret" });
  await user.click(beret);
  expect(beret).toBeChecked();
  expect(beret).toHaveAttribute("value", "pixels/beret");
  expect(form.checkValidity()).toBe(true);

  await user.click(screen.getByRole("button", { name: "Bloom" }));
  expect(screen.getByText("Beret")).toBeVisible();
  expect(form.checkValidity()).toBe(true);
});
