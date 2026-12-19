import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";

describe("toolchain smoke", () => {
  it("resolves the @/ alias", () => {
    expect(typeof HomePage).toBe("function");
  });
});
