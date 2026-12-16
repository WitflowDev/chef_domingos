import * as ImagePicker from 'expo-image-picker';
import { DEFAULT_BANNER_BACKGROUND, isBannerColorToken, normalizeBannerBackground } from '../lib/bannerColor';
import { supabase } from '../lib/supabase';
import type { HomeBanner } from '../lib/homeBanners';
import type { RestaurantId } from '../lib/menuI18n';

const BUCKET = 'loyalty-media';
const LINE = '\u001f';
const RESTAURANT_HIDDEN_PREFIX = 'restaurant-hidden:';

export type DiscountPresentation = {
  catalogId: string;
  titlePt: string | null;
  titleEn: string | null;
  subtitlePt: string | null;
  subtitleEn: string | null;
  imageUrl: string | null;
  imageFocusX: number;
  imageFocusY: number;
};

type PresentationRow = {
  catalog_id: string;
  title_pt: string | null;
  title_en: string | null;
  image_url: string | null;
};

type BannerRow = {
  id: string;
  title_pt: string;
  title_en: string;
  tag_pt: string;
  tag_en: string;
  image_url: string | null;
  sort_order: number;
};

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

function mapPresentation(row: PresentationRow): DiscountPresentation {
  const portuguese = unpackTitle(row.title_pt);
  const english = unpackTitle(row.title_en);
  return {
    catalogId: row.catalog_id,
    titlePt: portuguese.text,
    titleEn: english.text,
    subtitlePt: portuguese.extra,
    subtitleEn: english.extra,
    imageUrl: row.image_url,
    imageFocusX: portuguese.focus.x,
    imageFocusY: portuguese.focus.y,
  };
}

function mapBanner(row: BannerRow): HomeBanner {
  const portuguese = unpackTag(row.tag_pt);
  return {
    id: row.id,
    titlePt: row.title_pt,
    titleEn: row.title_en,
    tagPt: portuguese.subtitle,
    tagEn: row.tag_en,
    imageUrl: row.image_url,
    discountId: portuguese.discountId,
    imageFocusX: portuguese.focus.x,
    imageFocusY: portuguese.focus.y,
    backgroundColor: portuguese.backgroundColor,
    sortOrder: row.sort_order,
  };
}

export async function listDiscountPresentations(): Promise<DiscountPresentation[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('discount_presentation')
    .select('catalog_id, title_pt, title_en, image_url');
  if (error) throw error;
  return ((data ?? []) as PresentationRow[])
    .filter((row) => !row.catalog_id.startsWith(RESTAURANT_HIDDEN_PREFIX))
    .map(mapPresentation);
}

export async function isRestaurantHidden(restaurantId: RestaurantId): Promise<boolean> {
  const client = requireClient();
  const { data, error } = await client
    .from('discount_presentation')
    .select('title_pt')
    .eq('catalog_id', `${RESTAURANT_HIDDEN_PREFIX}${restaurantId}`)
    .maybeSingle();
  if (error) return false;
  return (data as { title_pt: string | null } | null)?.title_pt === '1';
}

export async function setRestaurantHidden(restaurantId: RestaurantId, hidden: boolean): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('discount_presentation').upsert({
    catalog_id: `${RESTAURANT_HIDDEN_PREFIX}${restaurantId}`,
    title_pt: hidden ? '1' : '0',
    title_en: null,
    image_url: null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function saveDiscountPresentation(input: DiscountPresentation): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('discount_presentation').upsert({
    catalog_id: input.catalogId,
    title_pt: packTitle(input.titlePt, input.subtitlePt, { x: input.imageFocusX, y: input.imageFocusY }),
    title_en: packTitle(input.titleEn, input.subtitleEn, null),
    image_url: blankToNull(input.imageUrl),
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function listHomeBanners(): Promise<HomeBanner[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('home_banners')
    .select('id, title_pt, title_en, tag_pt, tag_en, image_url, sort_order')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return ((data ?? []) as BannerRow[]).map(mapBanner);
}

export async function createHomeBanner(input: Omit<HomeBanner, 'id' | 'sortOrder'>): Promise<HomeBanner> {
  const client = requireClient();
  const { data: last, error: lastError } = await client
    .from('home_banners')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lastError) throw lastError;
  const sortOrder = ((last as { sort_order: number } | null)?.sort_order ?? -1) + 1;
  const { data, error } = await client
    .from('home_banners')
    .insert({
      title_pt: input.titlePt.trim(),
      title_en: input.titleEn.trim(),
      tag_pt: packTag(input.tagPt, input.discountId, { x: input.imageFocusX, y: input.imageFocusY }, input.backgroundColor),
      tag_en: input.tagEn.trim(),
      image_url: blankToNull(input.imageUrl),
      sort_order: sortOrder,
    })
    .select('id, title_pt, title_en, tag_pt, tag_en, image_url, sort_order')
    .single();
  if (error) throw error;
  return mapBanner(data as BannerRow);
}

export async function updateHomeBanner(banner: HomeBanner): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from('home_banners')
    .update({
      title_pt: banner.titlePt.trim(),
      title_en: banner.titleEn.trim(),
      tag_pt: packTag(banner.tagPt, banner.discountId, { x: banner.imageFocusX, y: banner.imageFocusY }, banner.backgroundColor),
      tag_en: banner.tagEn.trim(),
      image_url: blankToNull(banner.imageUrl),
    })
    .eq('id', banner.id);
  if (error) throw error;
}

export async function deleteHomeBanner(id: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('home_banners').delete().eq('id', id);
  if (error) throw error;
}

export async function pickPromoPhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('PHOTO_PERMISSION');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return result.assets[0].uri;
}

export async function uploadPromoImage(uri: string, folder: string): Promise<string> {
  const client = requireClient();
  const pathName = uri.split('?')[0].toLowerCase();
  const isPng = pathName.endsWith('.png');
  const ext = isPng ? 'png' : 'jpg';
  const contentType = isPng ? 'image/png' : 'image/jpeg';
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const response = await fetch(uri);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const { error } = await client.storage.from(BUCKET).upload(path, bytes, {
    contentType,
    upsert: false,
  });
  if (error) throw error;
  const { data } = client.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

const CENTER = { x: 0.5, y: 0.5 };

function formatFocus(focus: { x: number; y: number } | null): string {
  if (!focus) return '';
  const x = clampUnit(focus.x);
  const y = clampUnit(focus.y);
  if (x === 0.5 && y === 0.5) return '';
  return `${x.toFixed(3)},${y.toFixed(3)}`;
}

function parseFocus(value: string): { x: number; y: number } | null {
  const match = value.match(/^(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const x = Number(match[1]);
  const y = Number(match[2]);
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return null;
  return { x, y };
}

function packTitle(title: string | null, subtitle: string | null, focus: { x: number; y: number } | null): string | null {
  const main = title?.trim() ?? '';
  const second = subtitle?.trim() ?? '';
  const placed = formatFocus(focus);
  if (!main && !second && !placed) return null;
  if (!second && !placed) return main;
  if (!placed) return `${main}${LINE}${second}`;
  return `${main}${LINE}${second}${LINE}${placed}`;
}

function unpackTitle(value: string | null): { text: string | null; extra: string | null; focus: { x: number; y: number } } {
  if (!value) return { text: null, extra: null, focus: CENTER };
  const parts = value.split(LINE);
  let focus = CENTER;
  const placed = parseFocus(parts[parts.length - 1] ?? '');
  if (placed && parts.length > 1) {
    focus = placed;
    parts.pop();
  }
  return {
    text: parts[0] || null,
    extra: parts.slice(1).join(LINE) || null,
    focus,
  };
}

function packTag(
  subtitle: string,
  discountId: string | null,
  focus: { x: number; y: number } | null,
  backgroundColor: string | null,
): string {
  const placed = formatFocus(focus);
  const color = normalizeBannerBackground(backgroundColor);
  const storedColor = color === DEFAULT_BANNER_BACKGROUND ? '' : color;
  const parts = [subtitle.trim()];
  if (discountId || placed || storedColor) parts.push(discountId ?? '');
  if (placed || storedColor) parts.push(placed);
  if (storedColor) parts.push(storedColor);
  return parts.join(LINE);
}

function unpackTag(value: string): {
  subtitle: string;
  discountId: string | null;
  focus: { x: number; y: number };
  backgroundColor: string;
} {
  if (!value) return { subtitle: '', discountId: null, focus: CENTER, backgroundColor: DEFAULT_BANNER_BACKGROUND };
  const parts = value.split(LINE);
  let backgroundColor = DEFAULT_BANNER_BACKGROUND;
  const colorToken = parts[parts.length - 1] ?? '';
  if (isBannerColorToken(colorToken) && parts.length > 1) {
    backgroundColor = normalizeBannerBackground(colorToken);
    parts.pop();
  }
  let focus = CENTER;
  const placed = parseFocus(parts[parts.length - 1] ?? '');
  if (placed && parts.length > 1) {
    focus = placed;
    parts.pop();
  }
  let discountId: string | null = null;
  const tail = parts[parts.length - 1] ?? '';
  if (/^(money|percent)-[\w-]+$/.test(tail) && (parts.length > 1 || value.startsWith(LINE))) {
    discountId = tail;
    parts.pop();
  }
  while (parts.length > 0 && parts[parts.length - 1] === '' && parts.length > 1) parts.pop();
  return { subtitle: parts.join(LINE), discountId, focus, backgroundColor };
}

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function blankToNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}
