export const SEED_BANNER_ID = '00000000-0000-4000-8000-0000000000b1';

const SEED_BANNER_IMAGE = require('../assets/promo/banner-pizza-lab.png');

export type HomeBanner = {
  id: string;
  titlePt: string;
  titleEn: string;
  tagPt: string;
  tagEn: string;
  imageUrl: string | null;
  discountId: string | null;
  imageFocusX: number;
  imageFocusY: number;
  backgroundColor: string;
  sortOrder: number;
};

export type BannerCopy = {
  title: string;
  tag: string;
};

export function homeBannerImage(banner: Pick<HomeBanner, 'id' | 'imageUrl'>): number | { uri: string } {
  const remote = banner.imageUrl?.trim();
  if (remote) return { uri: remote };
  if (banner.id === SEED_BANNER_ID) return SEED_BANNER_IMAGE;
  return SEED_BANNER_IMAGE;
}

export function bannerCopy(banner: HomeBanner, language: string): BannerCopy {
  const english = language.toLowerCase().startsWith('en');
  const title = english
    ? banner.titleEn.trim() || banner.titlePt.trim()
    : banner.titlePt.trim() || banner.titleEn.trim();
  const tag = english
    ? banner.tagEn.trim() || banner.tagPt.trim()
    : banner.tagPt.trim() || banner.tagEn.trim();
  return { title, tag };
}
