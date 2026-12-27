import { Popover, Slider, Tooltip } from '@/components'
import { useSongScrubTimes } from '@/features/controls'
import { usePlayer } from '@/features/player'
import { Check, Gauge, Hourglass, Metronome, Pause, Play, Repeat, SkipBack, Volume2 } from '@/icons'
import { round } from '@/utils'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { ChevronDown, Timer } from 'lucide-react'
import React from 'react'
import {
  Button,
  Dialog,
  DialogTrigger,
  Menu,
  MenuItem,
  MenuTrigger,
  TooltipTrigger,
} from 'react-aria-components'
import type { SongConfig } from '@/types'
import { OptionRow, OptionSegmented, OptionSelect, OptionSwitch } from './OptionControls'
import { getSpeedPresetOptions } from './speedPresets'

type TransportBarProps = {
  isPlaying: boolean
  isLoading: boolean
  onTogglePlaying: () => void
  onClickRestart: () => void
  isLooping: boolean
  onToggleLoop: () => void
  isWaiting: boolean
  onToggleWaiting: () => void
  isMetronomeOn: boolean
  onToggleMetronome: () => void
  hands: 'left' | 'right' | 'both'
  onChangeHands: (hands: 'left' | 'right' | 'both') => void
  metronome: SongConfig['metronome']
  onChangeMetronome: (metronome: SongConfig['metronome']) => void
  isCountdownOn: boolean
  onToggleCountdown: () => void
}

export default function TransportBar({
  isPlaying,
  isLoading,
  onTogglePlaying,
  onClickRestart,
  isLooping,
  onToggleLoop,
  isWaiting,
  onToggleWaiting,
  isMetronomeOn,
  onToggleMetronome,
  hands,
  onChangeHands,
  metronome,
  onChangeMetronome,
  isCountdownOn,
  onToggleCountdown,
}: TransportBarProps) {
  const player = usePlayer()
  const { currentTime, duration } = useSongScrubTimes()
  const bpmModifier = useAtomValue(player.getBpmModifier())
  const volume = useAtomValue(player.volume)
  const measure = player.getMeasureForTime(player.getTime())?.number ?? 1
  const isBpmModified = Math.abs(bpmModifier - 1) > 0.001

  const speedOptions = getSpeedPresetOptions(bpmModifier)

  return (
    <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center border-t border-white/10 bg-[#0b0b0f] px-4 text-gray-200">
      <div className="flex items-center gap-3 justify-self-start">
        <Button
          className="text-gray-400 transition hover:text-white"
          onPress={onClickRestart}
          onMouseDown={(event) => event.preventDefault()}
        >
          <SkipBack className="h-5 w-5" />
        </Button>
        <Button
          className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-600 text-white shadow-[0_0_12px_rgba(139,92,246,0.35)] transition hover:bg-violet-500 active:scale-95"
          onPress={onTogglePlaying}
          onMouseDown={(event) => event.preventDefault()}
        >
          {isLoading ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5" />
          ) : (
            <Play className="h-5 w-5" />
          )}
        </Button>
        <div className="flex items-center gap-2 pl-2">
          <Volume2 className="h-4 w-4 text-gray-400" />
          <div className="w-24">
            <Slider
              orientation="horizontal"
              min={0}
              max={1}
              step={0.01}
              value={[volume]}
              onValueChange={(val) => player.setVolume(val[0])}
              className="h-2 w-full"
            />
          </div>
        </div>
      </div>
      <div className="flex items-center gap-5 justify-self-center">
        <div className="flex flex-col items-center select-none">
          <div className="flex items-baseline gap-1 font-mono">
            <span className="text-sm font-semibold text-white">{currentTime}</span>
            <span className="text-[11px] text-gray-500">/ {duration}</span>
          </div>
          <span className="text-[10px] font-semibold tracking-wider text-violet-400 uppercase">
            Measure {measure}
          </span>
        </div>
        <div className="h-6 w-px bg-white/10" />
        <div
          role="group"
          aria-label="Hands"
          className="flex items-center rounded-md border border-white/10 bg-white/5 p-0.5"
        >
          {(['both', 'left', 'right'] as const).map((id) => (
            <Button
              key={id}
              aria-label={`${id} hands`}
              aria-pressed={hands === id}
              onPress={() => onChangeHands(id)}
              onMouseDown={(event) => event.preventDefault()}
              className={clsx(
                'rounded px-2.5 py-0.5 text-xs font-medium transition',
                hands === id ? 'bg-white text-black' : 'text-gray-400 hover:text-white',
              )}
            >
              {id}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 justify-self-end">
        <div className="flex items-center gap-0.5">
          <TogglePill
            isActive={isMetronomeOn}
            label="Metronome"
            icon={<Metronome />}
            content="Metronome"
            onPress={onToggleMetronome}
          />
          <DialogTrigger>
            <Button
              aria-label="Metronome settings"
              className="rounded bg-[#1e2028] px-1 py-1.5 text-gray-400 transition hover:bg-[#232633] hover:text-white"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            <Popover placement="top" className="p-4">
              <Dialog aria-label="Metronome settings" className="flex w-64 flex-col gap-3 outline-none">
                <OptionRow label="Volume">
                  <OptionSegmented
                    label="Metronome volume"
                    value={metronome.volume >= 0.85 ? 'high' : metronome.volume >= 0.6 ? 'med' : 'low'}
                    onChange={(id) =>
                      onChangeMetronome({
                        ...metronome,
                        volume: id === 'high' ? 0.85 : id === 'med' ? 0.6 : 0.3,
                      })
                    }
                    options={[
                      { id: 'low', label: 'low' },
                      { id: 'med', label: 'med' },
                      { id: 'high', label: 'high' },
                    ]}
                  />
                </OptionRow>
                <OptionRow label="Speed">
                  <OptionSelect
                    label="Metronome speed"
                    value={String(metronome.speed)}
                    onChange={(v) => onChangeMetronome({ ...metronome, speed: Number(v) })}
                    options={[0.25, 0.5, 1, 2, 4]
                      .concat(
                        [0.25, 0.5, 1, 2, 4].includes(metronome.speed) ? [] : [metronome.speed],
                      )
                      .map((v) => ({ id: String(v), label: `${v}×` }))}
                  />
                </OptionRow>
                <OptionRow label="Emphasize first beat">
                  <OptionSwitch
                    label="Emphasize first beat"
                    isSelected={metronome.emphasizeFirst}
                    onChange={(v) => onChangeMetronome({ ...metronome, emphasizeFirst: v })}
                  />
                </OptionRow>
              </Dialog>
            </Popover>
          </DialogTrigger>
        </div>
        <TogglePill
          isActive={isWaiting}
          label="Wait mode"
          icon={<Hourglass />}
          content="Wait"
          onPress={onToggleWaiting}
        />
        <TogglePill
          isActive={isCountdownOn}
          label="Countdown"
          icon={<Timer />}
          content="Countdown"
          onPress={onToggleCountdown}
        />
        <TogglePill
          isActive={isLooping}
          label="Loop"
          icon={<Repeat />}
          content="Loop"
          onPress={onToggleLoop}
        />
          <MenuTrigger>
            <TooltipTrigger>
              <Button
                className={clsx(
                  'flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition',
                  isBpmModified
                    ? 'border-violet-500/30 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20'
                    : 'border-transparent bg-[#1e2028] text-gray-300 hover:bg-[#232633]',
                )}
              >
                <Gauge
                  className={
                    isBpmModified ? 'h-3.5 w-3.5 text-violet-200' : 'h-3.5 w-3.5 text-gray-400'
                  }
                />
                {round(bpmModifier * 100)}%
              </Button>
              <Tooltip>Playback speed</Tooltip>
            </TooltipTrigger>
            <Popover placement="bottom" className="min-w-[96px] p-0.5 text-sm">
              <Menu
                className="outline-none"
                onAction={(key) => {
                  const option = speedOptions.find((entry) => entry.id === key)
                  if (!option) {
                    return
                  }
                  player.setBpmModifier(option.value)
                }}
              >
                {speedOptions.map((option) => {
                  const isSelected = Math.abs(option.value - bpmModifier) < 0.001
                  return (
                    <MenuItem
                      id={option.id}
                      key={option.id}
                      className={clsx(
                        'flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition outline-none',
                        'data-[focused]:bg-zinc-700 data-[pressed]:bg-zinc-700',
                        isSelected && 'bg-zinc-800 text-white',
                      )}
                    >
                      {option.label}
                      {isSelected && <Check className="h-3.5 w-3.5 text-white" />}
                    </MenuItem>
                  )
                })}
              </Menu>
            </Popover>
          </MenuTrigger>
      </div>
    </div>
  )
}

type TogglePillProps = {
  isActive: boolean
  label: string
  icon: React.ReactElement<{ className: string }>
  content?: React.ReactNode
  onPress: () => void
  showStateText?: boolean
}

function TogglePill({
  isActive,
  label,
  icon,
  content,
  onPress,
  showStateText = true,
}: TogglePillProps) {
  const iconClasses = isActive ? 'h-3.5 w-3.5 text-violet-200' : 'h-3.5 w-3.5 text-gray-400'
  const styledIcon = React.cloneElement(icon, { className: iconClasses })
  const showContent = content !== undefined || showStateText
  return (
    <TooltipTrigger>
      <Button
        className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
          isActive
            ? 'border border-violet-500/30 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20'
            : 'border border-transparent bg-[#1e2028] text-gray-300 hover:bg-[#232633]'
        }`}
        onPress={onPress}
        onMouseDown={(event) => event.preventDefault()}
      >
        {styledIcon}
        {showContent &&
          (content ? (
            <span className="min-w-7 text-center">{content}</span>
          ) : (
            <span className="relative inline-flex min-w-7 justify-center">
              <span className="invisible">OFF</span>
              <span
                className={clsx(
                  'absolute inset-0 flex items-center justify-center transition-opacity',
                  isActive ? 'opacity-100' : 'opacity-0',
                )}
              >
                ON
              </span>
              <span
                className={clsx(
                  'absolute inset-0 flex items-center justify-center transition-opacity',
                  isActive ? 'opacity-0' : 'opacity-100',
                )}
              >
                OFF
              </span>
            </span>
          ))}
      </Button>
      <Tooltip>{label}</Tooltip>
    </TooltipTrigger>
  )
}
