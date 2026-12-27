import {
  drawCurlyBrace,
  drawFClef,
  drawGClef,
  drawKeySignature,
  drawStaffConnectingLine,
  drawStaffLines,
  drawTimeSignature,
  line,
  STAFF_SPACE,
} from '@/features/drawing'
import { drawLedgerLines, drawMusicNote, drawSymbol, getNoteY } from '@/features/drawing/sheet'
import { ScoreOptions, SongMeasure, SongNote } from '@/types'
import midiState from '../midi'
import { isHitNote, isMissedNote } from '../player'
import { getKey, getKeyDetails, getNote, glyphs, transposeMidi } from '../theory'
import { GivenState } from './canvas-renderer'

// Static engraved score ("Score" view): measures wrapped into systems, with a cursor
// that follows playback. Everything is drawn in "logical" units (staff height = 80) and
// scaled down to fit via ctx.scale.

export const DEFAULT_SCORE_OPTIONS: ScoreOptions = {
  cursor: 'continuous',
  measureNumbers: 'all',
  emphasizeSounding: false,
}

const SCALE = 0.56
const STAFF_H = 80
const SS = STAFF_SPACE
const MARGIN_X = 30
const TOP_PAD = 50
const TREBLE_OFFSET = 70
const BASS_OFFSET = TREBLE_OFFSET + STAFF_H + 95
const SYSTEM_H = 420
const STEM_LEN = SS * 3.5
const PRIMARY = '#794ae3'

const MUSIC_FONT = 'Leland'
const extraGlyphs = {
  noteheadHalf: '',
  noteheadWhole: '',
  dot: '',
  flag8Up: '',
  flag8Down: '',
  flag16Up: '',
  flag16Down: '',
  restWhole: '',
  restHalf: '',
  restQuarter: '',
}

type Staff = 'treble' | 'bass'
type Placed = { note: SongNote; x: number; staff: Staff; q: number; beat: number }
type LaidMeasure = {
  measure: SongMeasure
  label: number
  x: number
  w: number
  system: number
  beats: number
  quarterSec: number
  placed: Placed[]
}
type Layout = {
  items: unknown
  width: number
  measures: LaidMeasure[]
  systems: number
  headerEnd: number[]
  onsets: Array<{ time: number; x: number; system: number }>
}

let cache: Layout | undefined

function staffFor(state: GivenState, note: SongNote): Staff | undefined {
  const hand = state.hands?.[note.track]?.hand
  if (hand === 'none') return undefined
  return hand === 'right' ? 'treble' : 'bass'
}

function snapQuarterLength(q: number) {
  const values = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25]
  let best = values[0]
  for (const v of values) {
    if (Math.abs(v - q) < Math.abs(best - q)) best = v
  }
  return best
}

function keySigCount(state: GivenState) {
  return state.displayKeySignature ? getKeyDetails(state.displayKeySignature).notes.length : 0
}

function computeLayout(state: GivenState): Layout {
  const width = state.windowWidth / SCALE
  const items = state.items
  const measures = items.filter((i): i is SongMeasure => i.type === 'measure')
  const notes = items.filter((i): i is SongNote => i.type === 'note')
  const num = state.timeSignature?.numerator ?? 4
  const den = state.timeSignature?.denominator ?? 4
  const fullBeats = (num * 4) / den

  const firstHeader = SS * 8 + keySigCount(state) * SS + SS * 4
  const otherHeader = SS * 6 + keySigCount(state) * SS
  const usable = (sys: number) => width - MARGIN_X * 2 - (sys === 0 ? firstHeader : otherHeader)

  const isPickup = measures.length > 1 && measures[0].duration < measures[1].duration * 0.9

  // Assign notes to measures.
  const laid: LaidMeasure[] = measures.map((m, i) => {
    const neighborMax = Math.max(
      m.duration,
      measures[i - 1]?.duration ?? 0,
      measures[i + 1]?.duration ?? 0,
    )
    const quarterSec = neighborMax / fullBeats
    return {
      measure: m,
      label: isPickup ? m.number - 1 : m.number,
      x: 0,
      w: 0,
      system: 0,
      beats: Math.max(1, m.duration / quarterSec),
      quarterSec,
      placed: [],
    }
  })
  let mi = 0
  for (const note of notes) {
    while (mi < laid.length - 1 && note.time >= laid[mi + 1].measure.time - 1e-3) mi++
    const lm = laid[mi]
    if (!lm) continue
    const staff = staffFor(state, note)
    if (!staff) continue
    lm.placed.push({
      note,
      x: 0,
      staff,
      beat: Math.max(0, (note.time - lm.measure.time) / lm.quarterSec),
      q: snapQuarterLength(note.duration / lm.quarterSec),
    })
  }

  // Natural widths, then greedy line breaking.
  const natural = laid.map((lm) => {
    const onsets = new Set(lm.placed.map((p) => Math.round(p.beat * 8)))
    return 50 + Math.max(lm.beats * 52, onsets.size * 34)
  })
  let system = 0
  let used = 0
  let start = 0
  const flush = (end: number, isLast: boolean) => {
    const total = natural.slice(start, end).reduce((a, b) => a + b, 0)
    const avail = usable(system)
    const k = isLast && total < avail * 0.7 ? 1 : avail / total
    let x = MARGIN_X + (system === 0 ? firstHeader : otherHeader)
    for (let i = start; i < end; i++) {
      laid[i].system = system
      laid[i].x = x
      laid[i].w = natural[i] * k
      x += laid[i].w
    }
  }
  for (let i = 0; i < laid.length; i++) {
    if (used + natural[i] > usable(system) && i > start) {
      flush(i, false)
      system++
      used = 0
      start = i
    }
    used += natural[i]
  }
  if (laid.length) flush(laid.length, true)

  const onsets: Layout['onsets'] = []
  for (const lm of laid) {
    const pad = 22
    const inner = lm.w - pad * 2
    const seen = new Map<number, number>()
    for (const p of lm.placed) {
      p.x = lm.x + pad + (p.beat / lm.beats) * inner
      const key = Math.round(p.note.time * 1000)
      if (!seen.has(key)) {
        seen.set(key, p.x)
        onsets.push({ time: p.note.time, x: p.x, system: lm.system })
      }
    }
  }
  onsets.sort((a, b) => a.time - b.time)

  return {
    items,
    width: state.windowWidth,
    measures: laid,
    systems: laid.length ? laid[laid.length - 1].system + 1 : 0,
    headerEnd: [],
    onsets,
  }
}

function getLayout(state: GivenState): Layout {
  if (!cache || cache.items !== state.items || cache.width !== state.windowWidth) {
    cache = computeLayout(state)
  }
  return cache
}

export function renderScoreVis(state: Readonly<GivenState>): void {
  const { ctx } = state
  ctx.clearRect(0, 0, state.windowWidth, state.height)
  const layout = getLayout(state)
  if (!layout.systems) return

  const logicalW = state.windowWidth / SCALE
  const logicalH = state.height / SCALE
  const time = state.time

  // Current onset (cursor).
  let cursor: Layout['onsets'][number] | undefined = layout.onsets[0]
  for (const o of layout.onsets) {
    if (o.time <= time + 1e-3) cursor = o
    else break
  }
  const cursorSystem = cursor?.system ?? 0
  const opts = state.scoreOptions ?? DEFAULT_SCORE_OPTIONS
  let cursorX = cursor?.x ?? 0
  if (cursor && opts.cursor === 'continuous') {
    const next = layout.onsets.find((o) => o.time > cursor!.time + 1e-3)
    if (next && next.system === cursor.system && time > cursor.time) {
      const k = Math.min(1, (time - cursor.time) / (next.time - cursor.time))
      cursorX = cursor.x + (next.x - cursor.x) * k
    }
  }

  // Vertical scroll: keep the active system in view.
  const totalH = layout.systems * SYSTEM_H + TOP_PAD
  let scrollY = 0
  if (totalH > logicalH) {
    const top = TOP_PAD + cursorSystem * SYSTEM_H - 30
    scrollY = Math.min(Math.max(0, top), totalH - logicalH)
  }

  ctx.save()
  ctx.scale(SCALE, SCALE)
  ctx.translate(0, -scrollY)
  ctx.fillStyle = 'black'
  ctx.strokeStyle = 'black'

  const sigCount = keySigCount(state)
  for (let s = 0; s < layout.systems; s++) {
    const y0 = TOP_PAD + s * SYSTEM_H
    if (y0 + SYSTEM_H < scrollY || y0 > scrollY + logicalH) continue
    drawSystem(state, layout, s, y0, logicalW, sigCount)
  }

  // Cursor highlight.
  if (cursor) {
    const y0 = TOP_PAD + cursor.system * SYSTEM_H
    ctx.fillStyle = 'rgba(121,74,227,0.28)'
    ctx.beginPath()
    ctx.roundRect(
      cursorX - 26,
      y0 + TREBLE_OFFSET - SS * 2,
      52,
      BASS_OFFSET + STAFF_H - TREBLE_OFFSET + SS * 4,
      8,
    )
    ctx.fill()
    drawPressedKeys(state, cursor, y0)
  }
  ctx.restore()
}

// Guide: shows the keys currently pressed on the MIDI device at the cursor position.
// Green when the key belongs to the expected chord, red otherwise.
function drawPressedKeys(state: GivenState, cursor: { time: number; x: number }, y0: number) {
  const { ctx } = state
  const pressed = midiState.getPressedNotes()
  if (!pressed.size) return
  const expected = state.player.getExpectedMidi()
  const trebleTop = y0 + TREBLE_OFFSET
  const bassTop = y0 + BASS_OFFSET
  for (const midi of pressed.keys()) {
    const m = +midi
    const staff: Staff = m < getNote('C4') ? 'bass' : 'treble'
    const top = staff === 'treble' ? trebleTop : bassTop
    const y = getNoteY(m, staff, top, state.keySignature)
    const color = expected.has(m) ? '#16a34a' : '#dc2626'
    ctx.save()
    ctx.strokeStyle = color
    ctx.fillStyle = color
    drawLedgerLines(ctx, cursor.x - SS * 0.9, SS * 2.2, top, m, staff, state.keySignature)
    ctx.restore()
    drawMusicNote(ctx, cursor.x, y, color)
    const acc = accidentalFor(state, m)
    if (acc) drawSymbol(ctx, acc, cursor.x - SS * 1.6, y, STAFF_H * 0.9, color)
  }
}

function drawSystem(
  state: GivenState,
  layout: Layout,
  s: number,
  y0: number,
  logicalW: number,
  sigCount: number,
) {
  const { ctx } = state
  const trebleTop = y0 + TREBLE_OFFSET
  const bassTop = y0 + BASS_OFFSET
  const ms = layout.measures.filter((m) => m.system === s)
  if (!ms.length) return
  const startX = MARGIN_X
  const endX = ms[ms.length - 1].x + ms[ms.length - 1].w

  ctx.fillStyle = 'black'
  ctx.strokeStyle = 'black'
  drawStaffLines(ctx, startX, trebleTop, endX)
  drawStaffLines(ctx, startX, bassTop, endX)
  drawStaffConnectingLine(ctx, startX, trebleTop - 1, bassTop + STAFF_H + 1)
  const braceSize = bassTop + STAFF_H - trebleTop
  drawCurlyBrace(ctx, startX - 14, bassTop + STAFF_H, braceSize)

  const clefX = startX + SS
  drawGClef(ctx, clefX, trebleTop)
  drawFClef(ctx, clefX, bassTop)
  const keyX = clefX + SS * 3
  if (state.displayKeySignature) {
    drawKeySignature(ctx, keyX, trebleTop, state.displayKeySignature, 'treble')
    drawKeySignature(ctx, keyX, bassTop, state.displayKeySignature, 'bass')
  }
  if (s === 0 && state.timeSignature) {
    const tx = keyX + sigCount * SS + SS
    drawTimeSignature(ctx, tx, trebleTop, state.timeSignature)
    drawTimeSignature(ctx, tx, bassTop, state.timeSignature)
  }

  const isLastSystem = s === layout.systems - 1
  for (const lm of ms) {
    // Measure number.
    if (showMeasureNumber(state, lm, lm === ms[0])) {
      ctx.save()
      ctx.fillStyle = '#222'
      ctx.font = '19px serif'
      ctx.fillText(String(lm.label), lm.x + 3, trebleTop - SS * 1.4)
      ctx.restore()
    }
    // Bar line.
    const rightX = lm.x + lm.w
    ctx.save()
    const isFinal = isLastSystem && lm === ms[ms.length - 1]
    ctx.lineWidth = 2
    line(ctx, rightX, trebleTop, rightX, bassTop + STAFF_H)
    if (isFinal) {
      ctx.lineWidth = 6
      line(ctx, rightX + 4, trebleTop, rightX + 4, bassTop + STAFF_H)
    }
    ctx.restore()
    drawMeasureContent(state, lm, trebleTop, bassTop)
    drawTies(state, layout, lm, layout.measures.indexOf(lm), y0)
  }
  void logicalW
}

function showMeasureNumber(state: GivenState, lm: LaidMeasure, firstInSystem: boolean) {
  if (lm.label <= 0) return false
  switch ((state.scoreOptions ?? DEFAULT_SCORE_OPTIONS).measureNumbers) {
    case 'none':
      return false
    case 'systems':
      return firstInSystem
    case '4':
      return firstInSystem || lm.label % 4 === 0
    case '8':
      return firstInSystem || lm.label % 8 === 0
    default:
      return true
  }
}

function accidentalFor(state: GivenState, midi: number) {
  const key = getKey(midi, state.keySignature)
  const sig = state.displayKeySignature ? getKeyDetails(state.displayKeySignature) : undefined
  const inSig = sig ? (sig.notes as string[]).includes(key[0]) : false
  if (key.length === 2) {
    // Accidental already implied by the key signature: no symbol needed.
    if (inSig && ((key[1] === '#') === (sig!.type !== 'flat'))) return undefined
    return key[1] === '#' ? glyphs.accidentalSharp : glyphs.accidentalFlat
  }
  return inSig ? glyphs.accidentalNatural : undefined
}

function noteColor(state: GivenState, note: SongNote, dim: boolean) {
  if (dim) return '#bdbdc6'
  if (
    state.scoreOptions?.emphasizeSounding &&
    note.time <= state.time + 1e-3 &&
    state.time < note.time + note.duration
  ) {
    return PRIMARY
  }
  if (isMissedNote(state.player, note)) return '#9a9aa4'
  if (isHitNote(state.player, note)) return PRIMARY
  return '#000000'
}

function drawMeasureContent(state: GivenState, lm: LaidMeasure, trebleTop: number, bassTop: number) {
  const { ctx } = state
  const byStaff: Record<Staff, Placed[]> = { treble: [], bass: [] }
  for (const p of lm.placed) byStaff[p.staff].push(p)

  for (const staff of ['treble', 'bass'] as const) {
    const top = staff === 'treble' ? trebleTop : bassTop
    const placed = byStaff[staff]
    const dim =
      (staff === 'treble' && state.hand === 'left') || (staff === 'bass' && state.hand === 'right')

    // Rests.
    if (!placed.length) {
      const cx = lm.x + lm.w / 2
      drawSymbol(ctx, extraGlyphs.restWhole, cx - SS / 2, top + SS, STAFF_H, dim ? '#bdbdc6' : 'black')
    } else {
      for (let b = 0; b + 1 <= lm.beats + 1e-6; b++) {
        const sounding = placed.some(
          (p) => p.beat < b + 1 - 1e-3 && p.beat + p.note.duration / lm.quarterSec > b + 1e-3,
        )
        if (!sounding) {
          const x = lm.x + 22 + (b / lm.beats) * (lm.w - 44)
          drawSymbol(ctx, extraGlyphs.restQuarter, x, top + SS * 2, STAFF_H, dim ? '#bdbdc6' : 'black')
        }
      }
    }

    // Group chords by onset.
    const map = new Map<number, Placed[]>()
    for (const p of placed) {
      const k = Math.round(p.beat * 1000)
      const g = map.get(k)
      if (g) g.push(p)
      else map.set(k, [p])
    }
    const chords: Chord[] = [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, group]) => buildChord(state, group, top, staff, dim))

    // Beam runs: consecutive eighth-or-shorter chords inside the same beat.
    const runs: Chord[][] = []
    let run: Chord[] = []
    const flushRun = () => {
      if (run.length >= 2) runs.push(run)
      run = []
    }
    for (const c of chords) {
      const prev = run[run.length - 1]
      if (c.q <= 0.5 + 1e-6 && (!prev || Math.floor(prev.beat + 1e-6) === Math.floor(c.beat + 1e-6))) {
        run.push(c)
      } else {
        flushRun()
        if (c.q <= 0.5 + 1e-6) run.push(c)
      }
    }
    flushRun()
    for (const r of runs) {
      const avg = r.reduce((a, c) => a + c.avgY, 0) / r.length
      const up = avg >= top + STAFF_H / 2
      for (const c of r) c.up = up
      const beamY = up
        ? Math.min(...r.map((c) => c.minY)) - STEM_LEN
        : Math.max(...r.map((c) => c.maxY)) + STEM_LEN
      for (const c of r) {
        c.beamY = beamY
        c.beamed = true
      }
    }

    for (const c of chords) drawChord(state, c, top, staff)
    for (const r of runs) drawBeams(state, r)
  }
}

type Chord = {
  group: Placed[]
  x: number
  q: number
  beat: number
  ys: number[]
  minY: number
  maxY: number
  avgY: number
  up: boolean
  beamed: boolean
  beamY: number
  color: string
  dim: boolean
}

function buildChord(
  state: GivenState,
  group: Placed[],
  top: number,
  staff: Staff,
  dim: boolean,
): Chord {
  const ys = group.map((g) =>
    getNoteY(transposeMidi(g.note.midiNote, state.transpose), staff, top, state.keySignature),
  )
  const avgY = ys.reduce((a, b) => a + b, 0) / ys.length
  return {
    group,
    x: group[0].x,
    q: Math.min(...group.map((g) => g.q)),
    beat: group[0].beat,
    ys,
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
    avgY,
    up: avgY >= top + STAFF_H / 2,
    beamed: false,
    beamY: 0,
    color: noteColor(state, group[0].note, dim),
    dim,
  }
}

function stemXFor(c: Chord) {
  return c.up ? c.x + SS * 0.68 - 1 : c.x - SS / 2 + 1
}

function drawBeams(state: GivenState, run: Chord[]) {
  const { ctx } = state
  const thickness = SS * 0.5
  const dir = run[0].up ? 1 : -1 // beam hangs inward from the stem end
  const draw = (a: Chord, b: Chord) => {
    ctx.save()
    ctx.fillStyle = a.color
    const x1 = stemXFor(a) - 1
    const x2 = stemXFor(b) + 1
    const y = a.beamY
    ctx.fillRect(x1, dir === 1 ? y : y - thickness, x2 - x1, thickness)
    ctx.restore()
  }
  draw(run[0], run[run.length - 1])
  // Secondary beams for sixteenths.
  const step = thickness * 1.5 * dir
  for (let i = 0; i < run.length; i++) {
    if (run[i].q > 0.375 + 1e-6) continue
    const next = run[i + 1]
    const prev = run[i - 1]
    const a = run[i]
    ctx.save()
    ctx.fillStyle = a.color
    if (next && next.q <= 0.375 + 1e-6) {
      const x1 = stemXFor(a) - 1
      const x2 = stemXFor(next) + 1
      ctx.fillRect(x1, dir === 1 ? a.beamY + step : a.beamY + step - thickness, x2 - x1, thickness)
    } else if (!prev || prev.q > 0.375 + 1e-6) {
      const x1 = stemXFor(a) - 1
      ctx.fillRect(x1, dir === 1 ? a.beamY + step : a.beamY + step - thickness, SS * 0.8, thickness)
    }
    ctx.restore()
  }
}

function drawChord(state: GivenState, c: Chord, top: number, staff: Staff) {
  const { ctx } = state
  const { group, x, q, ys, minY, maxY, up: stemUp, color, dim } = c

  group.forEach((g, i) => {
    const midi = transposeMidi(g.note.midiNote, state.transpose)
    const y = ys[i]
    ctx.save()
    ctx.strokeStyle = color
    ctx.fillStyle = color
    drawLedgerLines(ctx, x - SS * 0.9, SS * 2.2, top, midi, staff, state.keySignature)
    ctx.restore()

    const col = noteColor(state, g.note, dim)
    if (g.q >= 4) {
      drawSymbol(ctx, extraGlyphs.noteheadWhole, x - SS / 2, y, STAFF_H, col)
    } else if (g.q >= 2) {
      drawSymbol(ctx, extraGlyphs.noteheadHalf, x - SS / 2, y, STAFF_H, col)
    } else {
      drawMusicNote(ctx, x, y, col)
    }
    const acc = accidentalFor(state, midi)
    if (acc) drawSymbol(ctx, acc, x - SS * 1.6, y, STAFF_H * 0.9, col)
    if (g.q === 3 || g.q === 1.5 || g.q === 0.75 || g.q === 0.375) {
      const onLine = Math.round((y - top) / (SS / 2)) % 2 === 0
      drawSymbol(ctx, extraGlyphs.dot, x + SS * 0.9, onLine ? y - SS / 2 : y, STAFF_H, col)
    }
  })

  if (q >= 4) return
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 2
  const stemX = stemXFor(c)
  const endY = c.beamed ? c.beamY : stemUp ? minY - STEM_LEN : maxY + STEM_LEN
  line(ctx, stemX, stemUp ? maxY : minY, stemX, endY)
  ctx.restore()
  if (q < 1 && !c.beamed) {
    const sixteenth = q <= 0.375 + 1e-6
    const glyph = stemUp
      ? sixteenth
        ? extraGlyphs.flag16Up
        : extraGlyphs.flag8Up
      : sixteenth
        ? extraGlyphs.flag16Down
        : extraGlyphs.flag8Down
    drawSymbol(ctx, glyph, stemX - 1, endY, STAFF_H, color)
  }
}

// Ties: same pitch carried over a barline (note ends exactly where the next one starts).
function drawTies(state: GivenState, layout: Layout, lm: LaidMeasure, idx: number, y0: number) {
  const next = layout.measures[idx + 1]
  if (!next) return
  const { ctx } = state
  const end = lm.measure.time + lm.measure.duration
  for (const p of lm.placed) {
    if (Math.abs(p.note.time + p.note.duration - end) > 0.03) continue
    const target = next.placed.find(
      (n) => n.staff === p.staff && n.note.midiNote === p.note.midiNote && n.beat < 0.05,
    )
    if (!target) continue
    const top = y0 + (p.staff === 'treble' ? TREBLE_OFFSET : BASS_OFFSET)
    const y = getNoteY(transposeMidi(p.note.midiNote, state.transpose), p.staff, top, state.keySignature)
    const below = y >= top + STAFF_H / 2
    const sameSystem = next.system === lm.system
    const x1 = p.x + SS * 0.2
    const x2 = sameSystem ? target.x - SS * 0.2 : lm.x + lm.w - 4
    const cy = y + (below ? SS * 0.7 : -SS * 0.7)
    const bulge = below ? SS * 0.9 : -SS * 0.9
    ctx.save()
    ctx.strokeStyle = '#000'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(x1, cy)
    ctx.quadraticCurveTo((x1 + x2) / 2, cy + bulge, x2, cy)
    ctx.stroke()
    ctx.restore()
  }
}
