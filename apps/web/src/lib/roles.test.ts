import { roleTones } from "./roles";

describe("roleTones", () => {
  it("maps every workspace role to a badge tone", () => {
    expect(roleTones).toEqual({
      OWNER: "amber",
      ADMIN: "blue",
      MEMBER: "zinc",
    });
  });
});
