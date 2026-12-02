import { describe, expect, it } from "vitest";
import { isInstallmentsAvailable } from "../installments";

describe("installment eligibility", () => {
  it("only enables installments for totals strictly above R$ 49.90", () => {
    expect(isInstallmentsAvailable(49.89)).toBe(false);
    expect(isInstallmentsAvailable(49.9)).toBe(false);
    expect(isInstallmentsAvailable(49.91)).toBe(true);
  });
});
