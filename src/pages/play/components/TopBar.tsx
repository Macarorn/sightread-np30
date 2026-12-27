import { Tooltip } from '@/components'
import { ArrowLeft, Hourglass, Settings } from '@/icons'
import type { ScoreOptions, VisualizationMode } from '@/types'
import { Cable, ChevronDown } from 'lucide-react'
import clsx from 'clsx'
import React, { MouseEvent, PropsWithChildren } from 'react'
import { Button, Dialog, DialogTrigger, TooltipTrigger } from 'react-aria-components'
import { Popover } from '@/components'
import { OptionRow, OptionSelect, OptionSwitch } from './OptionControls'

type TopBarProps = {
  title?: string
  subtitle?: string
  onClickBack: () => void
  onClickMidi: (e: MouseEvent<any>) => void
  onClickStats: (e: MouseEvent<any>) => void
  statsVisible: boolean
  isSettingsOpen: boolean
  onToggleSettings: () => void
  visualization: VisualizationMode
  onChangeVisualization: (mode: VisualizationMode) => void
  isWaiting: boolean
  onToggleWaiting: () => void
  scoreOptions: ScoreOptions
  onChangeScoreOptions: (options: ScoreOptions) => void
}

export default function TopBar({
  onClickBack,
  title,
  subtitle,
  onClickMidi,
  statsVisible,
  onClickStats,
  isSettingsOpen,
  onToggleSettings,
  visualization,
  onChangeVisualization,
  isWaiting,
  onToggleWaiting,
  scoreOptions,
  onChangeScoreOptions,
}: TopBarProps) {
  return (
    <div className="relative z-10 h-14 w-screen border-b border-white/10 bg-[#0b0b0f] px-4">
      <div className="grid h-full grid-cols-[1fr_auto_1fr] items-center">
        <div className="flex items-center gap-3 justify-self-start">
          <ButtonWithTooltip tooltip="Back" onClick={onClickBack}>
            <ArrowLeft size={22} />
          </ButtonWithTooltip>
          <div className="flex flex-col">
            {title && (
              <span
                className="max-w-[260px] truncate text-sm font-semibold text-white"
                title={title}
              >
                {title}
              </span>
            )}
            {subtitle && (
              <span className="text-xs font-medium tracking-wider text-gray-500 uppercase">
                {subtitle}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
        <div
          role="group"
          aria-label="View"
          className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5"
        >
          {[
            {
              id: 'score',
              label: 'Score',
              active: visualization === 'score',
              onPress: () => onChangeVisualization('score'),
            },
            {
              id: 'sheet',
              label: 'Sheet hero',
              active: visualization === 'sheet',
              onPress: () => onChangeVisualization('sheet'),
            },
            {
              id: 'falling-notes',
              label: 'Piano roll',
              active: visualization === 'falling-notes',
              onPress: () => onChangeVisualization('falling-notes'),
            },
          ].map((item) => (
            <Button
              key={item.id}
              aria-pressed={item.active}
              onPress={() => item.onPress()}
              className={clsx(
                'rounded-md px-3.5 py-1 text-sm font-medium transition',
                item.active ? 'bg-white text-black' : 'text-gray-400 hover:text-white',
              )}
            >
              {item.label}
            </Button>
          ))}
        </div>
        {visualization === 'score' && (
          <DialogTrigger>
            <Button
              aria-label="Score options"
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-gray-400 transition hover:text-white"
            >
              <ChevronDown className="h-4 w-4" />
            </Button>
            <Popover placement="bottom" className="p-4">
              <Dialog aria-label="Score options" className="flex w-72 flex-col gap-3 outline-none">
                <OptionRow label="Cursor">
                  <OptionSelect
                    label="Cursor"
                    value={scoreOptions.cursor}
                    onChange={(v) =>
                      onChangeScoreOptions({ ...scoreOptions, cursor: v as ScoreOptions['cursor'] })
                    }
                    options={[
                      { id: 'continuous', label: 'Continuous' },
                      { id: 'snap', label: 'Snap to note' },
                    ]}
                  />
                </OptionRow>
                <OptionRow label="Measure numbers">
                  <OptionSelect
                    label="Measure numbers"
                    value={scoreOptions.measureNumbers}
                    onChange={(v) =>
                      onChangeScoreOptions({
                        ...scoreOptions,
                        measureNumbers: v as ScoreOptions['measureNumbers'],
                      })
                    }
                    options={[
                      { id: 'all', label: 'Every measure' },
                      { id: '4', label: 'Every 4th' },
                      { id: '8', label: 'Every 8th' },
                      { id: 'systems', label: 'System starts' },
                      { id: 'none', label: 'None' },
                    ]}
                  />
                </OptionRow>
                <OptionRow label="Emphasize sounding notes">
                  <OptionSwitch
                    label="Emphasize sounding notes"
                    isSelected={scoreOptions.emphasizeSounding}
                    onChange={(v) => onChangeScoreOptions({ ...scoreOptions, emphasizeSounding: v })}
                  />
                </OptionRow>
              </Dialog>
            </Popover>
          </DialogTrigger>
        )}
        </div>
        <div className="flex items-center gap-3 justify-self-end">
          <Button
            aria-pressed={isWaiting}
            onPress={onToggleWaiting}
            className={clsx(
              'flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition',
              isWaiting
                ? 'border-violet-500/40 bg-violet-500/15 text-violet-200'
                : 'border-white/10 bg-white/5 text-gray-400 hover:text-white',
            )}
          >
            <Hourglass className="h-3.5 w-3.5" />
            {isWaiting ? 'Practice - Wait' : 'Practice'}
          </Button>
          <ButtonWithTooltip tooltip="Choose a MIDI device" onClick={onClickMidi}>
            <Cable size={22} />
          </ButtonWithTooltip>
          <ButtonWithTooltip
            tooltip="Song settings"
            isActive={isSettingsOpen}
            onClick={onToggleSettings}
          >
            <Settings size={22} />
          </ButtonWithTooltip>
        </div>
      </div>
    </div>
  )
}

type ButtonWithTooltipProps = PropsWithChildren<
  React.ComponentProps<typeof Button> & { tooltip: string; isActive?: boolean }
>

export function ButtonWithTooltip({
  tooltip,
  children,
  isActive,
  className,
  ...rest
}: ButtonWithTooltipProps) {
  return (
    <TooltipTrigger delay={0}>
      <Button
        {...rest}
        aria-label={rest['aria-label'] ?? tooltip}
        aria-pressed={typeof isActive === 'boolean' ? isActive : undefined}
        className={clsx(
          className,
          isActive ? 'fill-purple-primary text-purple-primary' : 'fill-white text-white',
          'hover:fill-purple-hover hover:text-purple-hover',
        )}
      >
        {children}
      </Button>
      <Tooltip> {tooltip} </Tooltip>
    </TooltipTrigger>
  )
}
