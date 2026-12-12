import { formatDate, formatDateTime } from "./format";

describe("formatDate", () => {
  it("formats a timestamp as a short US date", () => {
    const value = new Date(2026, 11, 12, 12, 0, 0).toISOString();

    expect(formatDate(value)).toBe("Dec 12, 2026");
  });
});

describe("formatDateTime", () => {
  it("formats a timestamp with the local time", () => {
    const value = new Date(2026, 11, 12, 14, 5, 0).toISOString();

    expect(formatDateTime(value)).toBe("Dec 12, 2026, 2:05 PM");
  });
});
