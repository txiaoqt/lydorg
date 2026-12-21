import { expect, it } from "vitest";
import { adminSignInError } from "./admin-sign-in-feedback";

it.each([4, 3, 2, 1])("shows %i attempts left", (remaining) => {
  expect(adminSignInError({ remaining })).toBe(
    `Invalid admin credentials. ${remaining} ${remaining === 1 ? "attempt" : "attempts"} remaining before lockout.`,
  );
});

it("uses the server's remaining lock time", () => {
  expect(adminSignInError({ remaining: 0, retry_minutes: 15 })).toContain("in 15 minutes");
  expect(adminSignInError({ remaining: 0, retry_minutes: 1 })).toContain("in 1 minute or");
  expect(adminSignInError(null)).toBe("Invalid admin credentials.");
});
