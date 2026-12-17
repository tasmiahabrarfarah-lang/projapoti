import { SITE_CONFIG } from '../config/site';

export function formatPrice(amount: number): string {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${SITE_CONFIG.currency.symbol}${formatted}`;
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
