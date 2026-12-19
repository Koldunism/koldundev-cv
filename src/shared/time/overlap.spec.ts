import { describe, expect, it } from "vitest";
import { describeAvailability, overlapHours, ownerClock } from "./overlap";

const OWNER = { tz: "Europe/Madrid", city: "Barcelona" };
const at = (iso: string) => new Date(iso);

describe("ownerClock", () => {
  it("is UTC+1 in winter and UTC+2 in summer, never a fixed offset", () => {
    expect(ownerClock(at("2026-01-13T14:00:00Z"), OWNER.tz)).toEqual({
      time: "15:00",
      utcOffsetLabel: "UTC+1",
    });
    expect(ownerClock(at("2026-07-14T13:00:00Z"), OWNER.tz)).toEqual({
      time: "15:00",
      utcOffsetLabel: "UTC+2",
    });
  });

  it("flips at the last Sunday of March and October, 01:00 UTC", () => {
    expect(ownerClock(at("2026-03-29T00:59:00Z"), OWNER.tz).utcOffsetLabel).toBe("UTC+1");
    expect(ownerClock(at("2026-03-29T01:00:00Z"), OWNER.tz).utcOffsetLabel).toBe("UTC+2");
    expect(ownerClock(at("2026-10-25T00:59:00Z"), OWNER.tz).utcOffsetLabel).toBe("UTC+2");
    expect(ownerClock(at("2026-10-25T01:00:00Z"), OWNER.tz).utcOffsetLabel).toBe("UTC+1");
  });

  it("labels a zone at UTC+0 as UTC", () => {
    expect(ownerClock(at("2026-01-13T10:00:00Z"), "UTC").utcOffsetLabel).toBe("UTC");
  });
});

describe("overlapHours (9:00–18:00 in both zones, on the visitor's working day)", () => {
  it.each([
    ["America/New_York", "2026-01-13T14:00:00Z", 3, "EST, Tuesday 09:00"],
    ["America/Los_Angeles", "2026-01-13T17:00:00Z", 0, "PST: no overlap"],
    ["Asia/Kolkata", "2026-01-13T03:30:00Z", 4, "IST: 4.5 h, rounded down"],
    ["Asia/Tokyo", "2026-01-13T00:00:00Z", 1, "JST"],
    ["UTC", "2026-01-13T10:00:00Z", 8, "UTC"],
    ["Europe/Madrid", "2026-01-13T10:00:00Z", 9, "same zone"],
    ["America/New_York", "2026-03-10T13:00:00Z", 4, "US already on DST, Europe not yet"],
    ["America/New_York", "2026-10-27T13:00:00Z", 4, "Europe back to winter, US still on DST"],
    ["America/New_York", "2026-07-14T13:00:00Z", 3, "both on DST"],
  ])("%s at %s → %i h (%s)", (visitorTz, iso, expected) => {
    expect(overlapHours(at(iso), visitorTz, OWNER.tz)).toBe(expected);
  });

  it("is always an integer between 0 and 9", () => {
    for (const tz of ["Pacific/Auckland", "Pacific/Kiritimati", "Asia/Kathmandu", "Etc/GMT+12"]) {
      for (let hour = 0; hour < 24; hour++) {
        const value = overlapHours(new Date(Date.UTC(2026, 5, 3, hour)), tz, OWNER.tz);
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(9);
      }
    }
  });
});

describe("describeAvailability", () => {
  const now = at("2026-01-13T14:00:00Z"); // Tuesday, 09:00 in New York, 15:00 in Barcelona

  it("happy path: both clocks and the overlap", () => {
    expect(describeAvailability(now, "America/New_York", OWNER)).toBe(
      "Barcelona 15:00 (UTC+1) · Your time 09:00 · ~3h of overlapping work hours",
    );
  });

  it("same timezone", () => {
    expect(describeAvailability(now, "Europe/Madrid", OWNER)).toBe(
      "Barcelona 15:00 (UTC+1) · Same timezone",
    );
  });

  it("no overlap is async-friendly", () => {
    expect(describeAvailability(at("2026-01-13T17:00:00Z"), "America/Los_Angeles", OWNER)).toBe(
      "Barcelona 18:00 (UTC+1) · Your time 09:00 · No overlapping work hours (async-friendly)",
    );
  });

  it.each([null, "Mars/Olympus", ""])("falls back to the owner clock only for %j", (zone) => {
    expect(describeAvailability(now, zone, OWNER)).toBe("Barcelona 15:00 (UTC+1)");
  });

  it("uses the summer offset in July", () => {
    expect(describeAvailability(at("2026-07-14T13:00:00Z"), "America/New_York", OWNER)).toBe(
      "Barcelona 15:00 (UTC+2) · Your time 09:00 · ~3h of overlapping work hours",
    );
  });
});
