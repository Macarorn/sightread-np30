import { InstrumentName, SoundFont } from './types'
import { parseMidiJsSoundfont } from './utils'

export const soundfonts: { [key in InstrumentName]?: SoundFont } = {}
const downloading: { [key in InstrumentName]?: Promise<void> } = {}

export async function loadInstrument(instrument: InstrumentName) {
  // Already downloaded.
  if (soundfonts[instrument]) {
    return Promise.resolve()
  }
  // In-progress already.
  if (downloading[instrument]) {
    return downloading[instrument]
  }

  // Original link:https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/${instrument}-mp3.js
  const soundfontDir = instrument === 'acoustic_grand_piano' ? 'SalC5Light2' : 'FluidR3_GM'
  const sfFetch = fetch(`/soundfonts/${soundfontDir}/${instrument}-mp3.js`)

  downloading[instrument] = (async () => {
    try {
      const res = await sfFetch
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${res.url}`)
      }
      soundfonts[instrument] = await parseMidiJsSoundfont(await res.text())
    } catch (err) {
      console.error(`Error fetching soundfont for: ${instrument}`, err)
      throw err
    } finally {
      delete downloading[instrument]
    }
  })()
  return downloading[instrument]
}
