import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateUser: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUnique,
      update: mocks.updateUser,
    },
  },
}));
vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    customers: {
      create: mocks.createCustomer,
      update: mocks.updateCustomer,
    },
  }),
}));

import { getOrCreateStripeCustomerId } from "@/lib/stripe-customers";

describe("getOrCreateStripeCustomerId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reuses and updates the Stripe customer linked to the account", async () => {
    mocks.findUnique.mockResolvedValue({ stripeCustomerId: "cus_existing" });
    mocks.updateCustomer.mockResolvedValue({ id: "cus_existing" });

    await expect(
      getOrCreateStripeCustomerId("user-1", "user@example.com", "Cliente"),
    ).resolves.toBe("cus_existing");

    expect(mocks.updateCustomer).toHaveBeenCalledWith("cus_existing", {
      email: "user@example.com",
      name: "Cliente",
    });
    expect(mocks.createCustomer).not.toHaveBeenCalled();
  });

  it("creates and persists one Stripe customer for an account", async () => {
    mocks.findUnique.mockResolvedValue({ stripeCustomerId: null });
    mocks.createCustomer.mockResolvedValue({ id: "cus_new" });

    await expect(
      getOrCreateStripeCustomerId("user-1", "user@example.com", "Cliente"),
    ).resolves.toBe("cus_new");

    expect(mocks.createCustomer).toHaveBeenCalledWith(
      {
        email: "user@example.com",
        name: "Cliente",
        metadata: { userId: "user-1" },
      },
      { idempotencyKey: "store-customer-user-1" },
    );
    expect(mocks.updateUser).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { stripeCustomerId: "cus_new" },
    });
  });
});
