import { AppBar, MarketingFooter, Modal, Sizer } from '@/components'
import { useSongManifest } from '@/features/data/library'
import {
  collectionsAtom,
  createCollection,
  deleteCollection,
  lastPlayedAtom,
  loadLibraryState,
  renameCollection,
  songKey,
  toggleSongInCollection,
} from '@/features/persist/library'
import { serverAvailableAtom, uploadToServer } from '@/features/data/library'
import { importMidiFile, isInitializedAtom, localDirsAtom } from '@/features/persist/persistence'
import { SongPreviewModal } from '@/features/SongPreview'
import { useEventListener } from '@/hooks'
import { ChevronDown, FolderOpen } from '@/icons'
import { Folder, FolderPlus, Library, Pencil, Trash2, Upload } from 'lucide-react'
import { SongMetadata } from '@/types'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import * as React from 'react'
import { useEffect, useState } from 'react'
import { Table } from './components'
import { PreviewPanel } from './components/PreviewPanel'
import ManageFoldersForm from './components/AddFolderForm'
import { SearchBox } from './components/Table/SearchBox'
import { TableSkeleton } from './components/Table/Table'

type View =
  | { type: 'all' | 'builtin' | 'imported' | 'server' }
  | { type: 'dir' | 'collection'; id: string }

function SidebarItem({
  icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  count: number
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      aria-current={active}
      onClick={onClick}
      className={clsx(
        'flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition',
        active ? 'bg-violet-100 font-semibold text-violet-800' : 'text-gray-700 hover:bg-gray-200',
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-xs text-gray-500">{count}</span>
    </button>
  )
}

// TODO: after an upload, scroll to the newly uploaded song / make it focused.
export default function SelectSongPage() {
  let songs: SongMetadata[] = useSongManifest()
  const isInitialized = useAtomValue(isInitializedAtom)
  const [isUploadFormOpen, setUploadForm] = useState<boolean>(false)
  const serverAvailable = useAtomValue(serverAvailableAtom)
  const [selectedKey, setSelectedKey] = useState<string>('')
  const selectedSongMeta = songs.find((s) => songKey(s) === selectedKey)
  const [isWide, setIsWide] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const update = () => setIsWide(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  const [search, setSearch] = useState('')
  const collections = useAtomValue(collectionsAtom)
  const lastPlayed = useAtomValue(lastPlayedAtom)
  const localDirs = useAtomValue(localDirsAtom)
  const [view, setView] = useState<View>({ type: 'all' })
  useEffect(() => {
    loadLibraryState()
  }, [])

  const isImported = (s: SongMetadata) => s.source === 'local' && s.id.startsWith('imported/')
  const counts = {
    all: songs.length,
    builtin: songs.filter((s) => s.source === 'builtin').length,
    imported: songs.filter(isImported).length,
    server: songs.filter((s) => s.source === 'server').length,
  }
  const visibleSongs = songs.filter((s) => {
    switch (view.type) {
      case 'builtin':
        return s.source === 'builtin'
      case 'imported':
        return isImported(s)
      case 'server':
        return s.source === 'server'
      case 'dir':
        return s.source === 'local' && s.id.split('/')[0] === view.id
      case 'collection':
        return !!collections.find((c) => c.id === view.id)?.songs.includes(songKey(s))
      default:
        return true
    }
  })
  const activeCollection =
    view.type === 'collection' ? collections.find((c) => c.id === view.id) : undefined

  const handleNewCollection = (forKey?: string) => {
    const name = window.prompt('Folder name')
    if (!name) return
    const id = createCollection(name)
    if (id && forKey) toggleSongInCollection(id, forKey)
    if (id && !forKey) setView({ type: 'collection', id })
  }

  useEventListener<KeyboardEvent>('keydown', (event) => {
    if (event.key === 'Escape') {
      setUploadForm(false)
    }
  })

  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [importError, setImportError] = useState('')
  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    setImportError('')
    let lastId = ''
    let lastSource: 'local' | 'server' = 'local'
    for (const file of files) {
      try {
        if (serverAvailable) {
          lastId = await uploadToServer(file)
          lastSource = 'server'
        } else {
          lastId = await importMidiFile(file)
          lastSource = 'local'
        }
      } catch (err) {
        setImportError(`No se pudo importar "${file.name}": no es un MIDI válido.`)
      }
    }
    if (lastId) setSelectedKey(songKey({ id: lastId, source: lastSource }))
  }

  const handleAddNew = (e: any) => {
    setUploadForm(true)
    e.stopPropagation()
  }

  const handleCloseAddNew = () => {
    setUploadForm(false)
  }

  return (
    <>
      <title>Select a song</title>
      <SongPreviewModal
        show={!!selectedSongMeta && !isWide}
        songMeta={selectedSongMeta}
        onClose={() => {
          setSelectedKey('')
        }}
      />
      <Modal show={isUploadFormOpen} onClose={handleCloseAddNew} className="w-[min(100vw,500px)]">
        <ManageFoldersForm onClose={handleCloseAddNew} />
      </Modal>
      <div className="flex h-screen w-full flex-col overflow-hidden bg-gray-50">
        <div className="shrink-0">
          <AppBar />
        </div>
        <div className="mx-auto flex min-h-0 w-full max-w-[1500px] flex-1 flex-col px-6 pt-4 pb-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 className="mr-2 text-xl font-semibold whitespace-nowrap text-gray-900">
              Learn a song
            </h2>
            <div className="min-w-[200px] flex-1">
              <SearchBox placeholder={'Search Titles'} onSearch={setSearch} autoFocus={true} />
            </div>
              <div role="group" aria-label="Song library filter" className="flex items-center gap-1">
            {(
              [
                ['all', 'All'],
                ['builtin', 'Built-in'],
                ['imported', 'Imported'],
                ['server', 'Server'],
              ] as const
            )
              .filter(([type]) => type !== 'server' || serverAvailable || counts.server > 0)
              .map(([type, label]) => (
              <button
                key={type}
                aria-pressed={view.type === type}
                onClick={() => setView({ type } as View)}
                className={clsx(
                  'cursor-pointer rounded-md px-3 py-1 text-sm font-medium transition',
                  view.type === type
                    ? 'bg-violet-600 text-white'
                    : 'text-gray-600 hover:bg-gray-200 hover:text-gray-900',
                )}
              >
                {label} <span className="opacity-70">{counts[type]}</span>
              </button>
            ))}
          </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".mid,.midi,audio/midi,audio/mid"
              multiple
              hidden
              onChange={handleImportFiles}
            />
            <button
              className={clsx(
                'cursor-pointer flex-nowrap whitespace-nowrap',
                'inline-flex items-center gap-2 rounded-md bg-violet-600 px-3 py-2 text-sm font-medium text-white shadow-sm',
                'transition-colors hover:bg-violet-500',
              )}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload width={16} height={16} />
              Importar MIDI
            </button>
            <button
              className={clsx(
                'cursor-pointer flex-nowrap whitespace-nowrap',
                'inline-flex items-center gap-2 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 shadow-sm',
                'transition-colors hover:bg-gray-50',
              )}
              onClick={handleAddNew}
            >
              <FolderOpen width={16} height={16} />
              Folders
              <ChevronDown width={16} height={16} />
            </button>
          </div>
          {importError && <p className="mt-2 text-sm text-red-600">{importError}</p>}
          <Sizer height={12} />
          <div className="flex min-h-0 flex-1 gap-4">
            <aside className="hidden w-40 shrink-0 flex-col gap-1 overflow-y-auto md:flex">
              <SidebarItem
                icon={<Library size={16} />}
                label="All songs"
                count={counts.all}
                active={view.type === 'all'}
                onClick={() => setView({ type: 'all' })}
              />
              {localDirs.length > 0 && (
                <p className="mt-3 px-2 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                  Scanned folders
                </p>
              )}
              {localDirs.map((dir) => (
                <SidebarItem
                  key={dir.id}
                  icon={<FolderOpen width={16} height={16} />}
                  label={dir.handle.name}
                  count={songs.filter((s) => s.source === 'local' && s.id.split('/')[0] === dir.id).length}
                  active={view.type === 'dir' && view.id === dir.id}
                  onClick={() => setView({ type: 'dir', id: dir.id })}
                />
              ))}
              <p className="mt-3 flex items-center justify-between px-2 text-xs font-semibold tracking-wider text-gray-500 uppercase">
                My folders
                <button
                  aria-label="New folder"
                  className="cursor-pointer rounded p-1 text-gray-500 hover:bg-gray-200 hover:text-violet-700"
                  onClick={() => handleNewCollection()}
                >
                  <FolderPlus size={16} />
                </button>
              </p>
              {collections.length === 0 && (
                <p className="px-2 text-xs text-gray-400">
                  Create a folder, then add songs with the folder icon on each row.
                </p>
              )}
              {collections.map((c) => (
                <SidebarItem
                  key={c.id}
                  icon={<Folder size={16} />}
                  label={c.name}
                  count={c.songs.filter((k) => songs.some((s) => songKey(s) === k)).length}
                  active={view.type === 'collection' && view.id === c.id}
                  onClick={() => setView({ type: 'collection', id: c.id })}
                />
              ))}
            </aside>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {activeCollection && (
                <div className="mb-2 flex items-center gap-2 text-sm text-gray-700">
                  <Folder size={16} />
                  <span className="font-semibold">{activeCollection.name}</span>
                  <button
                    aria-label="Rename folder"
                    className="cursor-pointer rounded p-1 text-gray-500 hover:bg-gray-200"
                    onClick={() => {
                      const name = window.prompt('Folder name', activeCollection.name)
                      if (name) renameCollection(activeCollection.id, name)
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    aria-label="Delete folder"
                    className="cursor-pointer rounded p-1 text-gray-500 hover:bg-red-100 hover:text-red-600"
                    onClick={() => {
                      if (window.confirm(`Delete folder "${activeCollection.name}"? Songs are kept.`)) {
                        deleteCollection(activeCollection.id)
                        setView({ type: 'all' })
                      }
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
              {isInitialized ? (
                <Table
                  rows={visibleSongs}
                  search={search}
                  onSelectRow={setSelectedKey}
                  selectedKey={selectedKey}
                  lastPlayed={lastPlayed}
                  collections={collections}
                  onToggleCollection={toggleSongInCollection}
                  onNewCollectionFor={(key) => handleNewCollection(key)}
                />
              ) : (
                <TableSkeleton />
              )}
            </div>
            {isWide && (
              <div className="min-h-0 w-[380px] shrink-0">
                <PreviewPanel songMeta={selectedSongMeta} />
              </div>
            )}
          </div>
        </div>
        <div className="shrink-0">
          <MarketingFooter />
        </div>
      </div>
    </>
  )
}
