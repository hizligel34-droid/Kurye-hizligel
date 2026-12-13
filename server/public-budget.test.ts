import { describe, expect, it } from "vitest";
import { isPublicStorageKey } from "./_core/publicStorage";
import { resetRequestBudgets, takeBudget } from "./_core/requestBudget";

describe("public request limits", () => {
  it("signs only the public marketing images", () => {
    expect(isPublicStorageKey("run-courier-pharmacy_ce755a7f.jpg")).toBe(true);
    expect(isPublicStorageKey("couriers/4/documents/identity/kimlik.jpg")).toBe(false);
    expect(isPublicStorageKey("orders/9/delivery/photo.jpg")).toBe(false);
    expect(isPublicStorageKey("../run-courier-vip_10294627.jpg")).toBe(false);
    expect(isPublicStorageKey("run-courier-vip_10294627.jpg/../../secret")).toBe(false);
  });

  it("stops a caller after the budget", () => {
    resetRequestBudgets();
    expect(takeBudget("demo", 2, 60_000, 1_000)).toBe(true);
    expect(takeBudget("demo", 2, 60_000, 1_100)).toBe(true);
    expect(takeBudget("demo", 2, 60_000, 1_200)).toBe(false);
    expect(takeBudget("demo", 2, 60_000, 61_000)).toBe(true);
  });
});
