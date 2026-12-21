import { describe, expect, it } from "vitest";
import type { AnchorView } from "@/modules/profile/application/cv-view";
import {
  anchorTarget,
  canonicalSearch,
  modeForAnchor,
  nextViewState,
  resolveInitialView,
} from "./view-state";

const IDS: ReadonlyMap<string, AnchorView> = new Map<string, AnchorView>([
  ["exp-ubix", "deep"],
  ["exp-santander", "deep"],
  ["skills-backend", "deep"],
  ["profile", "both"],
  ["availability", "both"],
  ["key-figures", "summary"],
]);

describe("resolveInitialView", () => {
  it("?view=deep with a valid anchor → deep, scroll to it, URL already canonical", () => {
    expect(resolveInitialView("?view=deep", "#exp-santander", IDS)).toEqual({
      mode: "deep",
      scrollTo: "exp-santander",
      normalizeUrl: false,
    });
  });

  it("?view=deep with an unknown anchor → deep, no scroll", () => {
    expect(resolveInitialView("?view=deep", "#exp-no-existe", IDS)).toEqual({
      mode: "deep",
      scrollTo: null,
      normalizeUrl: false,
    });
  });

  it("?view=foo → summary and the URL is normalized", () => {
    expect(resolveInitialView("?view=foo", "", IDS)).toEqual({
      mode: "summary",
      scrollTo: null,
      normalizeUrl: true,
    });
  });

  it("no params → summary, nothing to normalize", () => {
    expect(resolveInitialView("", "", IDS)).toEqual({
      mode: "summary",
      scrollTo: null,
      normalizeUrl: false,
    });
  });

  it("?view=summary is normalized to the bare URL", () => {
    expect(resolveInitialView("?view=summary", "", IDS).normalizeUrl).toBe(true);
  });

  it("a valid anchor without ?view still opens the deep view, since the target only exists there", () => {
    expect(resolveInitialView("", "#exp-ubix", IDS)).toEqual({
      mode: "deep",
      scrollTo: "exp-ubix",
      normalizeUrl: true,
    });
  });

  it("an unknown anchor never switches the view", () => {
    expect(resolveInitialView("", "#whatever", IDS).mode).toBe("summary");
  });

  it("an anchor both views show keeps the requested view and scrolls to it (#98)", () => {
    expect(resolveInitialView("?view=deep", "#profile", IDS)).toEqual({
      mode: "deep",
      scrollTo: "profile",
      normalizeUrl: false,
    });
    expect(resolveInitialView("", "#availability", IDS)).toEqual({
      mode: "summary",
      scrollTo: "availability",
      normalizeUrl: false,
    });
  });

  it("a summary-only anchor opens the summary, even from ?view=deep, and normalizes the URL (#98)", () => {
    expect(resolveInitialView("?view=deep", "#key-figures", IDS)).toEqual({
      mode: "summary",
      scrollTo: "key-figures",
      normalizeUrl: true,
    });
  });

  it("a repeated ?view takes the first value and is normalized", () => {
    expect(resolveInitialView("?view=deep&view=x", "", IDS)).toMatchObject({
      mode: "deep",
      normalizeUrl: true,
    });
  });
});

describe("anchorTarget", () => {
  it("accepts only ids the page really has, with the view that shows them", () => {
    expect(anchorTarget("#exp-ubix", IDS)).toEqual({ id: "exp-ubix", view: "deep" });
    expect(anchorTarget("exp-ubix", IDS)).toEqual({ id: "exp-ubix", view: "deep" });
    expect(anchorTarget("#key-figures", IDS)).toEqual({ id: "key-figures", view: "summary" });
    expect(anchorTarget("#nope", IDS)).toBeNull();
    expect(anchorTarget("", IDS)).toBeNull();
  });

  it("decodes percent-escapes and survives a malformed one", () => {
    expect(anchorTarget("#exp%2Dubix", IDS)).toEqual({ id: "exp-ubix", view: "deep" });
    expect(anchorTarget("#%E0%A4%A", IDS)).toBeNull();
  });
});

describe("modeForAnchor", () => {
  it("keeps the current view for an anchor both views show, and switches to the only view otherwise", () => {
    expect(modeForAnchor("summary", "both")).toBe("summary");
    expect(modeForAnchor("deep", "both")).toBe("deep");
    expect(modeForAnchor("summary", "deep")).toBe("deep");
    expect(modeForAnchor("deep", "summary")).toBe("summary");
  });
});

describe("canonicalSearch", () => {
  it("summary drops `view` and keeps any other param", () => {
    expect(canonicalSearch("?view=foo&a=1", "summary")).toBe("?a=1");
    expect(canonicalSearch("?view=deep", "summary")).toBe("");
  });

  it("deep puts a single `view=deep` first and keeps any other param", () => {
    expect(canonicalSearch("", "deep")).toBe("?view=deep");
    expect(canonicalSearch("?a=1&view=deep&view=x", "deep")).toBe("?view=deep&a=1");
  });
});

describe("nextViewState", () => {
  it("emits only when the mode really changes", () => {
    expect(nextViewState("summary", "deep")).toEqual({ mode: "deep", emit: true });
    expect(nextViewState("deep", "summary")).toEqual({ mode: "summary", emit: true });
    expect(nextViewState("deep", "deep")).toEqual({ mode: "deep", emit: false });
    expect(nextViewState("summary", "summary")).toEqual({ mode: "summary", emit: false });
  });
});
