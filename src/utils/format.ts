import { SITE_CONFIG } from '../config/site';

export function formatPrice(amount: number): string {
  return `${SITE_CONFIG.currency.symbol}${amount.toLocaleString('en-BD')}`;
}

export function getDiscountPercentage(
  price: number,
  originalPrice?: number,
  explicitDiscount?: number
): number | null {
  if (explicitDiscount && explicitDiscount > 0) {
    return explicitDiscount;
  }
  if (!originalPrice || originalPrice <= price) {
    return null;
  }
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}
