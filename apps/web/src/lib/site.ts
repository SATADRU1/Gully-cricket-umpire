export const APP_NAME = 'GullyUmpire';

/** The public web address. In the Android app, window.location is not the real site. */
export const SITE_URL =
  (import.meta.env.VITE_PUBLIC_URL as string | undefined) || window.location.origin;