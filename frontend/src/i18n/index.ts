import en from './en';
import te from './te';

export type Language = 'en' | 'te';
export type Translations = typeof en;

const translations: Record<Language, Translations> = { en, te };

export function t(lang: Language, key: keyof Translations): string | string[] | {title:string;desc:string}[] {
  const val = translations[lang][key] ?? translations['en'][key];
  return val as string | string[] | {title:string;desc:string}[];
}

export function ts(lang: Language, key: keyof Translations): string {
  return t(lang, key) as string;
}

export { en, te };
