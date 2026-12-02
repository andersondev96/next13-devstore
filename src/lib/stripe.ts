import "server-only";

import Stripe from "stripe";

let stripe: Stripe | undefined;

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY não está configurada.");
  }

  stripe ??= new Stripe(secretKey);
  return stripe;
}

export function getAppUrl() {
  const appUrl = process.env.APP_URL ?? process.env.NEXTAUTH_URL;
  if (!appUrl) {
    throw new Error("APP_URL ou NEXTAUTH_URL deve estar configurada.");
  }

  const parsedUrl = new URL(appUrl);
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("APP_URL deve usar HTTP ou HTTPS.");
  }

  return parsedUrl.origin;
}
