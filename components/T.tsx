'use client';
import { useEffect, useState } from 'react';
import { useLanguage } from './LanguageProvider';
import * as engine from '@/lib/t-engine';

/**
 * Auto-translate visible English text into the user's selected language.
 * Children MUST be a plain string. Use {variables} as text in template strings.
 *
 * Examples:
 *   <T>This week at home</T>
 *   <T>{`Welcome, ${name}!`}</T>  ← works but creates a new cache key per name
 *
 * Translations are cached in localStorage and shared across all <T> instances.
 */
export function T({ children }: { children: string }) {
  const { language } = useLanguage();
  const [, setTick] = useState(0);

  // One effect, and nothing at all on English.
  //
  // There are ~165 <T> in the app and dozens on a single screen. This used to
  // run two effects and register an engine subscription for every one of them,
  // even on English where the component just returns its children unchanged —
  // so an English household paid for a translation system it never used, on
  // every mount and unmount. Those subscriptions also meant one arriving
  // translation re-rendered every <T> on screen rather than the ones affected.
  useEffect(() => {
    if (language === 'English') return;
    engine.setLanguage(language);
    return engine.subscribe(() => setTick(n => n + 1));
  }, [language]);

  if (typeof children !== 'string') return <>{children}</>;
  if (language === 'English') return <>{children}</>;
  return <>{engine.getTranslation(children)}</>;
}

/** Hook variant — useful for placeholders, alt text, aria labels, etc. */
export function useT(text: string): string {
  const { language } = useLanguage();
  const [, setTick] = useState(0);
  // Same shape as <T> above, and for the same reason.
  useEffect(() => {
    if (language === 'English') return;
    engine.setLanguage(language);
    return engine.subscribe(() => setTick(n => n + 1));
  }, [language]);
  if (language === 'English' || !text) return text;
  return engine.getTranslation(text);
}
