import { en } from "./en.ts";
import { es } from "./es.ts";
import { ptBR, type Messages } from "./pt-BR.ts";

export const messages = { "pt-BR": ptBR, en, es } satisfies Record<
  string,
  Messages
>;

export type Locale = keyof typeof messages;
export type { Messages };

export const defaultLocale: Locale = "pt-BR";
export const locales = Object.keys(messages) as Locale[];

export const isLocale = (value: unknown): value is Locale =>
  locales.includes(value as Locale);

// unknown or missing locale -> default
export const getMessages = (locale: unknown) =>
  messages[isLocale(locale) ? locale : defaultLocale];
