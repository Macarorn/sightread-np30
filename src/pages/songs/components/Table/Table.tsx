import { Popover } from '@/components'
import { ChevronDown } from '@/icons'
import { Collection, songKey } from '@/features/persist/library'
import { SongMetadata } from '@/types'
import { formatTime } from '@/utils'
import clsx from 'clsx'
import { FolderPlus } from 'lucide-react'
import * as React from 'react'
import { useMemo, useState } from 'react'
import { useCollator, useFilter } from 'react-aria'
import {
  Button,
  Cell,
  Column,
  Menu,
  MenuItem,
  MenuTrigger,
  Table as RacTable,
  Row,
  TableBody,
  TableHeader,
} from 'react-aria-components'

type SongsTableProps = {
  rows: SongMetadata[]
  search: string
  onSelectRow: (key: string) => void
  selectedKey?: string
  lastPlayed?: Record<string, number>
  collections?: Collection[]
  onToggleCollection?: (collectionId: string, key: string) => void
  onNewCollectionFor?: (key: string) => void
}

type SortColumn = 'title' | 'composer' | 'lastPlayed' | 'duration'
type SortState = {
  column: SortColumn
  direction: 'ascending' | 'descending'
}

/** Built-in titles look like "Piece - Composer". */
export function splitTitle(title: string): { name: string; composer: string } {
  const idx = title.lastIndexOf(' - ')
  if (idx < 0) return { name: title, composer: '' }
  return { name: title.slice(0, idx), composer: title.slice(idx + 3) }
}

export function timeAgo(ts?: number): string {
  if (!ts) return 'Never'
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000))
  if (sec < 60) return 'Just now'
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`
  return `${Math.floor(sec / 86400)}d ago`
}

const headerClass =
  'border-b border-gray-200 px-4 py-2 text-sm font-semibold tracking-wider text-gray-500 uppercase'

function SortHeader({ label, sortDirection, right }: { label: string; sortDirection?: string; right?: boolean }) {
  return (
    <div className={clsx('relative flex items-center', right && 'justify-end')}>
      <span className="truncate pr-[var(--sort-icon-gap)]">{label}</span>
      <span className="absolute right-0 flex h-4 w-4 items-center justify-center">
        {sortDirection && (
          <ChevronDown className={clsx('h-4 w-4', sortDirection === 'descending' && 'rotate-180')} />
        )}
      </span>
    </div>
  )
}

export default function Table({
  rows,
  search,
  onSelectRow,
  selectedKey,
  lastPlayed = {},
  collections = [],
  onToggleCollection,
  onNewCollectionFor,
}: SongsTableProps) {
  const { contains } = useFilter({ sensitivity: 'base' })
  const collator = useCollator({ numeric: true, sensitivity: 'base' })
  const [sortDescriptor, setSortDescriptor] = useState<SortState>({
    column: 'title',
    direction: 'ascending',
  })

  const filtered = useMemo(() => {
    if (!search) return rows
    return rows.filter((row) => contains(row.title, search))
  }, [contains, rows, search])

  const sorted = useMemo(() => {
    const next = [...filtered]
    const { column, direction } = sortDescriptor
    next.sort((a, b) => {
      let cmp = 0
      if (column === 'duration') {
        cmp = a.duration - b.duration
      } else if (column === 'lastPlayed') {
        cmp = (lastPlayed[songKey(a)] ?? 0) - (lastPlayed[songKey(b)] ?? 0)
      } else if (column === 'composer') {
        cmp = collator.compare(splitTitle(a.title).composer, splitTitle(b.title).composer)
      }
      if (cmp === 0) {
        cmp = collator.compare(splitTitle(a.title).name, splitTitle(b.title).name)
        if (column !== 'title' && direction === 'descending') cmp = -cmp
      }
      return direction === 'descending' ? -cmp : cmp
    })
    return next
  }, [collator, filtered, sortDescriptor, lastPlayed])

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
      style={{
        ['--sort-icon-gap' as any]: '1.5rem',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <RacTable
          aria-label="Songs"
          className="flex h-full w-full flex-col text-sm"
          sortDescriptor={sortDescriptor}
          onSortChange={(descriptor) =>
            setSortDescriptor({
              column: descriptor.column as SortColumn,
              direction: descriptor.direction as SortState['direction'],
            })
          }
        >
          <TableHeader className="table w-full table-fixed bg-gray-50 pr-[15px]">
            <Column id="title" isRowHeader allowsSorting className={clsx(headerClass, 'text-left')}>
              {({ sortDirection }) => <SortHeader label="Title" sortDirection={sortDirection} />}
            </Column>
            <Column id="composer" allowsSorting className={clsx(headerClass, 'w-40 text-left')}>
              {({ sortDirection }) => <SortHeader label="Composer" sortDirection={sortDirection} />}
            </Column>
            <Column id="lastPlayed" allowsSorting className={clsx(headerClass, 'w-28 text-left')}>
              {({ sortDirection }) => <SortHeader label="Last played" sortDirection={sortDirection} />}
            </Column>
            <Column id="duration" allowsSorting className={clsx(headerClass, 'w-24 text-right')}>
              {({ sortDirection }) => <SortHeader label="Length" sortDirection={sortDirection} right />}
            </Column>
            <Column id="actions" className={clsx(headerClass, 'w-14')}>
              <span className="sr-only">Folders</span>
            </Column>
          </TableHeader>
          <TableBody
            className="block flex-1 overflow-y-auto [scrollbar-gutter:stable]"
            items={sorted}
            dependencies={[selectedKey, collections, lastPlayed, onToggleCollection, onNewCollectionFor]}
            renderEmptyState={() => <div className="p-5 text-2xl">No results</div>}
          >
            {(item) => {
              const { name, composer } = splitTitle(item.title)
              const key = songKey(item)
              return (
                <Row
                  id={key}
                  className={clsx(
                    'table w-full table-fixed cursor-pointer text-gray-900 hover:bg-violet-50',
                    key === selectedKey && 'bg-violet-100',
                  )}
                  onAction={() => onSelectRow(key)}
                >
                  <Cell className="border-b border-gray-200 px-4 py-2">
                    <span className="block truncate whitespace-nowrap">{name}</span>
                  </Cell>
                  <Cell className="w-40 border-b border-gray-200 px-4 py-2 text-gray-500">
                    <span className="block truncate whitespace-nowrap">{composer || '-'}</span>
                  </Cell>
                  <Cell className="w-28 border-b border-gray-200 px-4 py-2 text-gray-500">
                    {timeAgo(lastPlayed[key])}
                  </Cell>
                  <Cell
                    className="w-24 border-b border-gray-200 px-4 py-2 text-right text-gray-500"
                    style={{ paddingRight: 'calc(1rem + var(--sort-icon-gap))' }}
                  >
                    {formatTime(Number(item.duration))}
                  </Cell>
                  <Cell className="w-14 border-b border-gray-200 px-2 py-1 text-center">
                    <MenuTrigger>
                      <Button
                        aria-label={`Add ${name} to a folder`}
                        className="rounded p-1.5 text-gray-400 hover:bg-violet-100 hover:text-violet-700"
                      >
                        <FolderPlus size={16} />
                      </Button>
                      <Popover placement="bottom end" className="min-w-[180px] p-1">
                        <Menu
                          className="outline-none"
                          onAction={(action) => {
                            if (action === '__new__') onNewCollectionFor?.(key)
                            else onToggleCollection?.(String(action), key)
                          }}
                        >
                          {collections.map((c) => (
                            <MenuItem
                              id={c.id}
                              key={c.id}
                              className="flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-200 outline-none data-[focused]:bg-zinc-700"
                            >
                              {c.name}
                              {c.songs.includes(key) && <span aria-label="in folder">&#10003;</span>}
                            </MenuItem>
                          ))}
                          <MenuItem
                            id="__new__"
                            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-violet-300 outline-none data-[focused]:bg-zinc-700"
                          >
                            + New folder...
                          </MenuItem>
                        </Menu>
                      </Popover>
                    </MenuTrigger>
                  </Cell>
                </Row>
              )
            }}
          </TableBody>
        </RacTable>
      </div>
      <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
        <span>
          {sorted.length} {sorted.length === 1 ? 'song' : 'songs'}
        </span>
      </div>
    </div>
  )
}

export function TableSkeleton() {
  const rows = Array.from({ length: 8 })
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="table w-full table-fixed bg-gray-50">
          <div className="table-row">
            <div className="table-cell border-b border-gray-200 px-4 py-2 text-sm font-semibold tracking-wider text-gray-500 uppercase">
              Title
            </div>
            <div className="table-cell border-b border-gray-200 px-4 py-2 text-right text-sm font-semibold tracking-wider text-gray-500 uppercase">
              Length
            </div>
          </div>
        </div>
        <div className="block flex-1 overflow-y-auto">
          {rows.map((_, index) => (
            <div key={index} className="table w-full table-fixed">
              <div className="table-row" style={{ height: '36.5px' }}>
                <div className="table-cell border-b border-gray-200 px-4 py-2 align-middle">
                  <div className="shimmer h-4 w-[65%] rounded bg-gray-200" />
                </div>
                <div className="table-cell border-b border-gray-200 px-4 py-2 text-right align-middle">
                  <div className="shimmer ml-auto h-4 w-12 rounded bg-gray-200" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
        <span className="shimmer h-3 w-24 rounded bg-gray-200" />
      </div>
    </div>
  )
}
