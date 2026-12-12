'use client';
import { useTranslations } from 'next-intl';
import { brand } from '@/config/brand';

/** next-intl's `t` with the brand name always available as {brand}. */
export function useT(ns?: string) {
  const t = useTranslations(ns);
  return (key: string, values?: Record<string, string | number | Date>) => t(key, { brand: brand.name, ...values });
}
