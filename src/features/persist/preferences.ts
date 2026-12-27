import type { ScoreOptions, SongConfig } from '@/types'
import Storage from './storage'

/**
 * Global practice preferences. Unlike per-song settings these follow the user across
 * songs and reloads (view mode, speed, hands, Wait, display options...).
 */
export type Preferences = {
  visualization?: SongConfig['visualization']
  speed?: number
  left?: boolean
  right?: boolean
  waiting?: boolean
  countdownEnabled?: boolean
  muteOtherHand?: boolean
  computerKeyboard?: boolean
  pianoRange?: 'auto' | '76'
  noteLabels?: SongConfig['noteLabels']
  coloredNotes?: boolean
  score?: ScoreOptions
}

const KEY = 'sightread:preferences'

export function getPreferences(): Preferences {
  return Storage.get<Preferences>(KEY) ?? {}
}

export function savePreferences(patch: Preferences) {
  Storage.set(KEY, { ...getPreferences(), ...patch })
}

/** Picks the preference-backed fields out of a song config. */
export function preferencesFromConfig(config: SongConfig): Preferences {
  return {
    visualization: config.visualization,
    left: config.left,
    right: config.right,
    waiting: config.waiting,
    countdownEnabled: config.countdownEnabled,
    muteOtherHand: config.muteOtherHand,
    computerKeyboard: config.computerKeyboard,
    pianoRange: config.pianoRange,
    noteLabels: config.noteLabels,
    coloredNotes: config.coloredNotes,
    score: config.score,
  }
}

/** Config fields from saved preferences, ignoring anything unset. */
export function applyPreferences(config: SongConfig, prefs: Preferences): SongConfig {
  const { speed: _speed, ...rest } = prefs
  const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined))
  return { ...config, ...defined }
}
