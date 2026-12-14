import type { PosDiscount } from './posDiscountCatalog';

export type DiscountCardTheme = 'light' | 'dark';

const PORTUGUESE = require('../assets/portuguese-lab-food.jpg');

const CARD_IMAGES: Record<string, number> = {
  'money-5': require('../assets/promo/money-5.png'),
  'money-10': require('../assets/promo/money-10.png'),
  'money-20': require('../assets/promo/money-20.png'),
  'money-30': require('../assets/promo/money-30.png'),
  'percent-10': require('../assets/promo/percent-10-plate.png'),
  'percent-20': require('../assets/promo/percent-20-plate.png'),
  'percent-30': require('../assets/promo/percent-30-plate.png'),
};

const DARK_CARDS = new Set(['percent-10', 'percent-20', 'percent-30']);

export function discountCardImage(id: string, imageUrl?: string | null): number | { uri: string } {
  const remote = imageUrl?.trim();
  if (remote) return { uri: remote };
  return CARD_IMAGES[id] ?? PORTUGUESE;
}

export function discountCardTheme(id: string): DiscountCardTheme {
  return DARK_CARDS.has(id) ? 'dark' : 'light';
}

function localizedLine(portuguese: string, english: string, language: string): string | null {
  const chosen = language.toLowerCase().startsWith('en')
    ? english || portuguese
    : portuguese || english;
  return chosen.length > 0 ? chosen : null;
}

function moneyOfferCopyKey(euroValue: number | null): 'v5' | 'v10' | 'v20' | 'v30' {
  switch (euroValue) {
    case 5:
      return 'v5';
    case 10:
      return 'v10';
    case 20:
      return 'v20';
    case 30:
      return 'v30';
    default:
      return 'v5';
  }
}

export function discountDefaultLines(
  discount: PosDiscount,
  t: (key: string) => string,
): { title: string; subtitle: string } {
  switch (discount.kind) {
    case 'money': {
      const offerKey = moneyOfferCopyKey(discount.euroValue);
      return {
        title: t(`offers.${offerKey}.title`),
        subtitle: t(`offers.${offerKey}.tag`),
      };
    }
    case 'percent':
      return {
        title: t(`staff.catalogItems.${discount.id}`),
        subtitle: t('staff.catalogPercent'),
      };
    case 'article':
      return {
        title: t(`staff.catalogItems.${discount.id}`),
        subtitle: t('staff.catalogArticle'),
      };
    default: {
      const unexpected: never = discount.kind;
      return unexpected;
    }
  }
}

export function discountCustomerCopy(
  discount: PosDiscount,
  t: (key: string, options?: Record<string, unknown>) => string,
  options?: {
    language?: string;
    presentation?: {
      titlePt: string | null;
      titleEn: string | null;
      subtitlePt?: string | null;
      subtitleEn?: string | null;
    } | null;
  },
) {
  const language = options?.language ?? 'pt';
  const customTitle = localizedLine(
    options?.presentation?.titlePt?.trim() ?? '',
    options?.presentation?.titleEn?.trim() ?? '',
    language,
  );
  const customSubtitle = localizedLine(
    options?.presentation?.subtitlePt?.trim() ?? '',
    options?.presentation?.subtitleEn?.trim() ?? '',
    language,
  );
  const till = {
    title: customTitle ?? t(`staff.catalogItems.${discount.id}`),
    description: t('rewards.tillDiscountDescription', { count: discount.pointsCost ?? 0 }),
  };
  switch (discount.kind) {
    case 'money': {
      const offerKey = moneyOfferCopyKey(discount.euroValue);
      return {
        title: customTitle ?? t(`offers.${offerKey}.title`),
        description: t(`offers.${offerKey}.description`),
        restaurantName: customSubtitle ?? t(`offers.${offerKey}.tag`),
      };
    }
    case 'percent':
      return { ...till, restaurantName: customSubtitle ?? t('staff.catalogPercent') };
    case 'article':
      return { ...till, restaurantName: customSubtitle ?? t('staff.catalogArticle') };
    default: {
      const unexpected: never = discount.kind;
      return unexpected;
    }
  }
}
