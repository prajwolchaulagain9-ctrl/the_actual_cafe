import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import NepaliDate from 'nepali-date';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(amount: number, currency: string = '₨') {
  return `${currency} ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount)}`;
}

export function formatToBS(date: Date | string) {
  try {
    const d = new Date(date);
    const nepaliDate = new NepaliDate(d);
    return nepaliDate.format('YYYY-MM-DD');
  } catch {
    return String(date);
  }
}

export function isValidNepalPhone(phone: string) {
  const regex = /^(?:\+977[- ]?)?(9[78]\d{8})$/;
  return regex.test(phone);
}

export function getSafePhone(phone: string) {
  return phone.replace(/^(?:\+977)?(9[78])(\d{4})(\d{4})$/, '+977 $1-XXXX$3');
}
