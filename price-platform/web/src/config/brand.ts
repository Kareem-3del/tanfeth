/**
 * The platform's name is not decided yet — everything that says it reads from here.
 * Change NEXT_PUBLIC_BRAND_NAME (and the tagline) at build time; nothing else needs editing.
 */
export const brand = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || 'منصة الأسعار',
  tagline: process.env.NEXT_PUBLIC_BRAND_TAGLINE || 'ذاكرة أسعار المشتريات الحكومية',
  /** One or two letters for the mark; defaults to the name's first letter. */
  mark: process.env.NEXT_PUBLIC_BRAND_MARK || '',
};

export const brandMark = (): string => brand.mark || Array.from(brand.name.replace(/^منصة\s+/, '').replace(/^ال/, ''))[0] || 'س';
