/** Complete sign-in on the same deployment that received its PKCE callback. */
export function getAuthReturnUrl(callbackUrl: string, path = '/'): string {
  const origin = new URL(callbackUrl).origin;
  const home = new URL('/', origin).href;
  // Only application paths are allowed, never another hostname or scheme.
  if (!path.startsWith('/') || path.startsWith('//')) return home;
  try {
    const target = new URL(path, origin);
    return target.origin === origin ? target.href : home;
  } catch {
    return home;
  }
}
