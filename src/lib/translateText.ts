export type PromoLanguage = 'pt' | 'en';

type MemoryResponse = {
  responseStatus?: number;
  responseData?: { translatedText?: string };
};

export async function translateText(text: string, from: PromoLanguage, to: PromoLanguage): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (from === to) return trimmed;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed.slice(0, 400))}&langpair=${from}|${to}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('TRANSLATE');
  const body = (await response.json()) as MemoryResponse;
  const translated = decodeEntities(body.responseData?.translatedText?.trim() ?? '');
  if (body.responseStatus !== 200 || !translated || translated.includes('MYMEMORY WARNING')) {
    throw new Error('TRANSLATE');
  }
  return translated;
}

export async function fillMissingTranslation(pt: string, en: string): Promise<{ pt: string; en: string }> {
  const portuguese = pt.trim();
  const english = en.trim();
  if (portuguese && !english) {
    return { pt: portuguese, en: await translateOrCopy(portuguese, 'pt', 'en') };
  }
  if (english && !portuguese) {
    return { pt: await translateOrCopy(english, 'en', 'pt'), en: english };
  }
  return { pt: portuguese, en: english };
}

async function translateOrCopy(text: string, from: PromoLanguage, to: PromoLanguage): Promise<string> {
  try {
    return await translateText(text, from, to);
  } catch {
    return text;
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
