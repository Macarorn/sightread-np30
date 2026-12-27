import { useSong } from '@/features/data'
import { SongScrubBar, useSongScrubTimes } from '@/features/controls'
import { usePlayer } from '@/features/player'
import {
  masteryAtom,
  resetMastery,
  setAllMasteredBars,
  songKey,
  toggleMasteredBar,
} from '@/features/persist/library'
import { SongPreview } from '@/features/SongPreview/SongPreview'
import { usePlayerState, useSize } from '@/hooks'
import type { SongMetadata, VisualizationMode } from '@/types'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { Check, Maximize2, Minimize2, Music, Pause, Play, RotateCcw, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from 'react-aria-components'
import { createSearchParams, useNavigate } from 'react-router'

const VIEWS: Array<{ id: VisualizationMode; label: string }> = [
  { id: 'falling-notes', label: 'Piano roll' },
  { id: 'sheet', label: 'Sheet Hero' },
  { id: 'score', label: 'Score' },
]

// Sheet and score are drawn for a full-size player. Render them on a larger virtual canvas and
// scale it down so a small preview shows the whole staff instead of a zoomed-in corner.
const VIEW_SCALE: Record<VisualizationMode, number> = { 'falling-notes': 1, sheet: 0.42, score: 0.62 }

function ScaledView({ scale, children }: { scale: number; children: React.ReactNode }) {
  const { width, height, measureRef } = useSize()
  return (
    <div ref={measureRef} className="absolute inset-0 overflow-hidden">
      <div
        style={{
          width: width / scale,
          height: height / scale,
          transform: `scale(${scale})`,
          transformOrigin: '0 0',
        }}
      >
        {children}
      </div>
    </div>
  )
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">{label}</div>
      <div className="mt-0.5 truncate text-sm font-semibold text-gray-900">{value}</div>
    </div>
  )
}

export function PreviewPanel({ songMeta }: { songMeta?: SongMetadata }) {
  if (!songMeta) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-gray-300 p-8 text-center text-gray-500">
        <Music size={28} />
        <p className="text-sm">Select a song to preview it here.</p>
      </div>
    )
  }
  // Remount per song so playback, view and progress state never leak between songs.
  return <Panel key={songKey(songMeta)} songMeta={songMeta} />
}

function Panel({ songMeta }: { songMeta: SongMetadata }) {
  const { id, source, title } = songMeta
  const key = songKey(songMeta)
  const player = usePlayer()
  const playerState = usePlayerState()
  const navigate = useNavigate()
  const { data: song } = useSong(id, source)
  const { currentTime, duration } = useSongScrubTimes()
  const [view, setView] = useState<VisualizationMode>('falling-notes')
  const [expanded, setExpanded] = useState(false)
  const mastery = useAtomValue(masteryAtom)[key]

  useEffect(() => () => player.stop(), [player])

  const bars = song?.measures.length ?? mastery?.total ?? 0
  const mastered = (mastery?.bars ?? []).filter((b) => b <= bars)
  const percent = bars ? Math.round((mastered.length / bars) * 100) : 0

  const keySig = song?.keySignature ?? 'C'
  const ts = song?.timeSignature
  const bpm = song?.bpms?.[0]?.bpm

  const open = (practice: boolean) => {
    const search = createSearchParams({ id, source, ...(practice ? { mode: 'practice' } : {}) })
    navigate({ pathname: '/play', search: `?${search.toString()}` })
  }
  const light = view !== 'falling-notes'

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto [&>*]:shrink-0 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      <h3
        className="shrink-0 truncate text-lg leading-tight font-semibold text-gray-900"
        title={title}
      >
        {title}
      </h3>

      <div>
        <div
          className="relative h-48 shrink-0 overflow-hidden rounded-xl border border-gray-200"
          style={{ background: light ? '#ffffff' : '#21242b' }}
        >
          <ScaledView key={view} scale={VIEW_SCALE[view]}>
            <SongPreview songId={id} source={source} visualization={view} />
          </ScaledView>
        </div>
        <div
          role="group"
          aria-label="Preview view"
          className="mt-2 grid grid-cols-3 rounded-lg bg-gray-100 p-0.5"
        >
          {VIEWS.map((v) => (
            <button
              key={v.id}
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
              className={clsx(
                'cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition',
                view === v.id ? 'bg-violet-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-800',
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
        <Button
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-600 transition hover:bg-gray-200/60 hover:text-violet-600"
          onPress={() => player.toggle()}
          aria-label={playerState.playing ? 'Pause preview' : 'Play preview'}
        >
          {playerState.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>
        <SongScrubBar height={8} className="min-w-0 flex-1" trackClassName="bg-gray-200" />
        <span className="shrink-0 font-mono text-[11px] text-gray-500">
          {currentTime} / {duration}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Meta label="Key" value={`${keySig} major`} />
        <Meta label="Time" value={ts ? `${ts.numerator}/${ts.denominator}` : '-'} />
        <Meta label="Tempo" value={bpm ? `♩ = ${Math.round(bpm)}` : '-'} />
      </div>

      <div className="flex gap-2">
        <Button
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 font-semibold text-white shadow transition hover:bg-violet-500 active:bg-violet-700"
          onPress={() => open(false)}
        >
          <Play className="h-4 w-4" /> Play
        </Button>
        <Button
          className="flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-3 font-semibold text-gray-800 transition hover:bg-gray-50"
          onPress={() => open(true)}
        >
          <Target className="h-4 w-4" /> Practice
        </Button>
      </div>

      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] font-semibold tracking-wider text-gray-400 uppercase">
              Progress
            </div>
            <div className="mt-1 text-2xl font-semibold text-gray-900">{percent}% mastered</div>
            <div className="text-xs text-gray-500">
              {mastered.length} / {bars} bars mastered
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              aria-label="Mark all bars mastered"
              title="Mark all bars mastered"
              disabled={!bars}
              onClick={() => setAllMasteredBars(key, bars, true)}
              className="cursor-pointer rounded p-1.5 text-gray-500 hover:bg-gray-200 disabled:opacity-40"
            >
              <Check size={14} />
            </button>
            <button
              aria-label="Reset progress"
              disabled={!mastered.length}
              onClick={() => resetMastery(key)}
              className="flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-200 disabled:opacity-40"
            >
              <RotateCcw size={12} /> Reset
            </button>
            <button
              aria-label={expanded ? 'Collapse bars' : 'Expand bars'}
              onClick={() => setExpanded((e) => !e)}
              className="cursor-pointer rounded p-1.5 text-gray-500 hover:bg-gray-200"
            >
              {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>
        <div
          className={clsx('mt-3 flex gap-px', expanded && 'flex-wrap')}
          aria-label="Bars"
        >
          {Array.from({ length: bars }, (_, i) => i + 1).map((bar) => {
            const done = mastered.includes(bar)
            return (
              <button
                key={bar}
                aria-label={`Bar ${bar}${done ? ' mastered' : ''}`}
                aria-pressed={done}
                title={`Bar ${bar}`}
                onClick={() => toggleMasteredBar(key, bar, bars)}
                className={clsx(
                  'cursor-pointer rounded-[1px] transition-colors',
                  expanded ? 'h-5 w-[calc((100%-15px)/16)]' : 'h-6 min-w-0 flex-1',
                  done ? 'bg-violet-500' : 'bg-gray-300 hover:bg-gray-400',
                )}
              />
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-gray-400">Click a bar to mark it as mastered.</p>
      </div>
    </div>
  )
}
