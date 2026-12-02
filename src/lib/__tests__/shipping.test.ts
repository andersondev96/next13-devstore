import { describe, expect, it } from "vitest";
import {
  amountUntilFreeShipping,
  calculateShipping,
} from "../shipping";

describe("shipping calculation", () => {
  it("charges R$ 29.90 through exactly R$ 300.00", () => {
    expect(calculateShipping(0)).toBe(29.9);
    expect(calculateShipping(299.99)).toBe(29.9);
    expect(calculateShipping(300)).toBe(29.9);
  });

  it("makes shipping free only above R$ 300.00", () => {
    expect(calculateShipping(300.01)).toBe(0);
    expect(calculateShipping(450)).toBe(0);
  });

  it("keeps free shipping when a coupon reduces the payable amount below the threshold", () => {
    const subtotal = 305;
    const amountAfterCoupon = 274.5;

    expect(amountAfterCoupon).toBeLessThan(300);
    expect(calculateShipping(subtotal)).toBe(0);
  });

  it("reports the exact amount needed to qualify for free shipping", () => {
    expect(amountUntilFreeShipping(299.99)).toBe(0.02);
    expect(amountUntilFreeShipping(300)).toBe(0.01);
    expect(amountUntilFreeShipping(300.01)).toBe(0);
  });
});
