export const MAX_INSTALLMENTS = 12;

const MINIMUM_INSTALLMENT_TOTAL_CENTS = 4_990;

export function isInstallmentsAvailable(total: number) {
  return Math.round(total * 100) > MINIMUM_INSTALLMENT_TOTAL_CENTS;
}
