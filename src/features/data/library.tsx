import builtinSongManifest from '@/manifest.json'
import { SongMetadata, SongSource } from '@/types'
import { getKey } from '@/utils'
import { atom, getDefaultStore, useAtomValue } from 'jotai'
import { localSongsAtom } from '../persist'
import { parseMidi } from '../parsers'
import { getServerSongUrl } from './index'

// MIDI files that live on the server (the `midi` folder next to docker-compose.yml). nginx
// lists them as JSON at /library/. Missing or unreachable (e.g. in `bun run dev`): no songs.
type ListingEntry = { name: string; type: 'file' | 'directory' }
async function listDir(path: string): Promise<ListingEntry[]> {
  const res = await fetch(`/library/${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return []
  return res.json()
}

/** True when the page is served by the Docker image, whose /library/ accepts uploads. */
async function probeServer(): Promise<boolean> {
  try {
    const res = await fetch('/library/', { headers: { Accept: 'application/json' } })
    return res.ok && (res.headers.get('content-type') ?? '').includes('json')
  } catch {
    return false
  }
}

async function loadServerSongs(): Promise<SongMetadata[]> {
  const ids: string[] = []
  const walk = async (dir: string, depth: number) => {
    for (const e of await listDir(dir)) {
      if (e.type === 'file' && /\.midi?$/i.test(e.name)) ids.push(dir + e.name)
      else if (e.type === 'directory' && depth < 3) await walk(`${dir}${e.name}/`, depth + 1)
    }
  }
  try {
    await walk('', 0)
  } catch {
    return []
  }
  const songs = await Promise.all(
    ids.map(async (id): Promise<SongMetadata | undefined> => {
      try {
        const res = await fetch(getServerSongUrl(id))
        const song = parseMidi(new Uint8Array(await res.arrayBuffer()))
        const base = id.split('/').pop()!.replace(/\.midi?$/i, '').replace(/_/g, ' ')
        return {
          id,
          file: id,
          title: base,
          difficulty: 0,
          duration: Math.round(song.duration),
          source: 'server',
        }
      } catch {
        return undefined
      }
    }),
  )
  return songs.filter((s): s is SongMetadata => !!s)
}

const serverSongsAtom = atom<SongMetadata[]>([])
export const serverAvailableAtom = atom(false)
async function refreshServerSongs() {
  const store = getDefaultStore()
  store.set(serverAvailableAtom, await probeServer())
  store.set(serverSongsAtom, await loadServerSongs())
}
serverSongsAtom.onMount = () => {
  refreshServerSongs()
}

/** Saves a MIDI file into the server's shared library. Returns the new song id. */
export async function uploadToServer(file: File): Promise<string> {
  const name = file.name.replace(/[^\w .()\-]/g, '_')
  const res = await fetch(getServerSongUrl(name), { method: 'PUT', body: file })
  if (!res.ok) throw new Error(`Upload failed (${res.status})`)
  await refreshServerSongs()
  return name
}

const builtinMetadata: Array<[string, SongMetadata]> = Object.values(builtinSongManifest).map(
  (metadata) => {
    const key = getKey(metadata.id, metadata.source as SongSource)
    return [key, metadata as SongMetadata]
  },
)

const builtinMetadataAtom = atom(builtinMetadata)
const storageMetadataAtom = atom((get) => {
  const songs = Array.from(get(localSongsAtom).values()).flatMap((x) => x)
  return songs.map((x) => [getKey(x.id, x.source), x]) as [string, SongMetadata][]
})
const serverMetadataAtom = atom((get) =>
  get(serverSongsAtom).map((x) => [getKey(x.id, x.source), x] as [string, SongMetadata]),
)

export const songManifestAtom = atom<Map<string, SongMetadata>>((get) => {
  const builtinMetadata = get(builtinMetadataAtom)
  const storageMetadata = get(storageMetadataAtom)
  return new Map([...builtinMetadata, ...get(serverMetadataAtom), ...storageMetadata])
})

const songManifestAsListAtom = atom<Array<SongMetadata>>((get) => {
  const songManifest = get(songManifestAtom)
  return Array.from(songManifest.values())
})

export function useSongManifest(): SongMetadata[] {
  const songManifestAsList = useAtomValue(songManifestAsListAtom)
  return songManifestAsList
}

export function useSongMetadata(id: string, source: SongSource): SongMetadata | undefined {
  const key = getKey(id, source)
  const songManifest = useAtomValue(songManifestAtom)
  return songManifest.get(key)
}
