import "server-only";

import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export async function getOrCreateStripeCustomerId(
  userId: string,
  email: string,
  name: string,
): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  const stripe = getStripe();
  if (user.stripeCustomerId) {
    await stripe.customers.update(user.stripeCustomerId, { email, name });
    return user.stripeCustomerId;
  }

  const customer = await stripe.customers.create(
    {
      email,
      name,
      metadata: { userId },
    },
    { idempotencyKey: `store-customer-${userId}` },
  );
  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}
