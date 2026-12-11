import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import type { HomeBanner } from '../lib/homeBanners';

const BUCKET = 'loyalty-media';

export type DiscountPresentation = {
  catalogId: string;
  titlePt: string | null;
  titleEn: string | null;
  imageUrl: string | null;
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
  return {
    catalogId: row.catalog_id,
    titlePt: row.title_pt,
    titleEn: row.title_en,
    imageUrl: row.image_url,
  };
}

function mapBanner(row: BannerRow): HomeBanner {
  return {
    id: row.id,
    titlePt: row.title_pt,
    titleEn: row.title_en,
    tagPt: row.tag_pt,
    tagEn: row.tag_en,
    imageUrl: row.image_url,
    sortOrder: row.sort_order,
  };
}

export async function listDiscountPresentations(): Promise<DiscountPresentation[]> {
  const client = requireClient();
  const { data, error } = await client
    .from('discount_presentation')
    .select('catalog_id, title_pt, title_en, image_url');
  if (error) throw error;
  return ((data ?? []) as PresentationRow[]).map(mapPresentation);
}

export async function saveDiscountPresentation(input: DiscountPresentation): Promise<void> {
  const client = requireClient();
  const { error } = await client.from('discount_presentation').upsert({
    catalog_id: input.catalogId,
    title_pt: blankToNull(input.titlePt),
    title_en: blankToNull(input.titleEn),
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
      tag_pt: input.tagPt.trim(),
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
      tag_pt: banner.tagPt.trim(),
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

function blankToNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}
