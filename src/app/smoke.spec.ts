import { describe, expect, it } from "vitest";
import HomePage from "@/app/(cv)/page";

describe("toolchain smoke", () => {
  it("resolves the @/ alias", () => {
    expect(typeof HomePage).toBe("function");
  });
});
