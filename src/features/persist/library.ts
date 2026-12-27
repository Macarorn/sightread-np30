import type { SongMetadata } from '@/types'
import { getKey } from '@/utils'
import * as jotai from 'jotai'
import Storage from './storage'

/**
 * User-organised song library: custom folders ("collections") and last-played times.
 * Songs are referenced by their manifest key (`source/id`) so folders can mix built-in,
 * imported and scanned songs.
 */
export type Collection = { id: string; name: string; songs: string[] }

const COLLECTIONS_KEY = 'sightread:collections'
const LAST_PLAYED_KEY = 'sightread:last-played'
const MASTERY_KEY = 'sightread:mastery'

export const collectionsAtom = jotai.atom<Collection[]>([])
export const lastPlayedAtom = jotai.atom<Record<string, number>>({})

/** Bars the user marked as mastered, per song key. `total` is the song's bar count. */
export type Mastery = { bars: number[]; total: number }
export const masteryAtom = jotai.atom<Record<string, Mastery>>({})

const store = jotai.getDefaultStore()

/** Loads persisted library state. Call from an effect (browser only). */
export function loadLibraryState() {
  store.set(collectionsAtom, Storage.get<Collection[]>(COLLECTIONS_KEY) ?? [])
  store.set(lastPlayedAtom, Storage.get<Record<string, number>>(LAST_PLAYED_KEY) ?? {})
  store.set(masteryAtom, Storage.get<Record<string, Mastery>>(MASTERY_KEY) ?? {})
}

function saveMastery(next: Record<string, Mastery>) {
  store.set(masteryAtom, next)
  Storage.set(MASTERY_KEY, next)
}

export function toggleMasteredBar(key: string, bar: number, total: number) {
  const all = store.get(masteryAtom)
  const bars = all[key]?.bars ?? []
  const next = bars.includes(bar) ? bars.filter((b) => b !== bar) : [...bars, bar]
  saveMastery({ ...all, [key]: { bars: next, total } })
}

export function setAllMasteredBars(key: string, total: number, mastered: boolean) {
  saveMastery({
    ...store.get(masteryAtom),
    [key]: { bars: mastered ? Array.from({ length: total }, (_, i) => i + 1) : [], total },
  })
}

export function resetMastery(key: string) {
  const { [key]: _removed, ...rest } = store.get(masteryAtom)
  saveMastery(rest)
}

export function songKey(song: Pick<SongMetadata, 'id' | 'source'>) {
  return getKey(song.id, song.source)
}

function saveCollections(next: Collection[]) {
  store.set(collectionsAtom, next)
  Storage.set(COLLECTIONS_KEY, next)
}

export function createCollection(name: string): string | undefined {
  const trimmed = name.trim()
  if (!trimmed) return undefined
  const current = Storage.get<Collection[]>(COLLECTIONS_KEY) ?? store.get(collectionsAtom)
  const id = crypto.randomUUID()
  saveCollections([...current, { id, name: trimmed, songs: [] }])
  return id
}

export function renameCollection(id: string, name: string) {
  const trimmed = name.trim()
  if (!trimmed) return
  saveCollections(store.get(collectionsAtom).map((c) => (c.id === id ? { ...c, name: trimmed } : c)))
}

export function deleteCollection(id: string) {
  saveCollections(store.get(collectionsAtom).filter((c) => c.id !== id))
}

export function toggleSongInCollection(collectionId: string, key: string) {
  saveCollections(
    store.get(collectionsAtom).map((c) => {
      if (c.id !== collectionId) return c
      const has = c.songs.includes(key)
      return { ...c, songs: has ? c.songs.filter((s) => s !== key) : [...c.songs, key] }
    }),
  )
}

/** Safe to call from anywhere in the browser; doesn't need loadLibraryState first. */
export function recordPlayed(song: Pick<SongMetadata, 'id' | 'source'>) {
  const map = { ...(Storage.get<Record<string, number>>(LAST_PLAYED_KEY) ?? {}) }
  map[songKey(song)] = Date.now()
  Storage.set(LAST_PLAYED_KEY, map)
  store.set(lastPlayedAtom, map)
}
