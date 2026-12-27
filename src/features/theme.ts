/**
 * Site theme for the non-player pages. The /play routes always opt out (they have their own
 * dark UI), so the attribute is only set elsewhere. The matching inline script in root.tsx
 * sets it before first paint to avoid a light flash.
 */
export type Theme = 'dark' | 'light'

const KEY = 'sightread:theme'

export function getStoredTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function setStoredTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme)
  } catch {}
}

/** Pages that ship their own dark UI and must not be remapped. */
const OPT_OUT = ['/play', '/freeplay']
function isOptOutPath(pathname: string) {
  return OPT_OUT.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export function applyTheme(pathname: string) {
  const el = document.documentElement
  if (isOptOutPath(pathname)) {
    el.removeAttribute('data-theme')
  } else {
    el.setAttribute('data-theme', getStoredTheme())
  }
}

/** Inline script (string) run in <head> before paint. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${KEY}')==='light'?'light':'dark';var p=location.pathname;if(p.length>1&&p.charAt(p.length-1)==='/')p=p.slice(0,-1);if(p!=='/play'&&p!=='/freeplay')document.documentElement.setAttribute('data-theme',t)}catch(e){}})()`
