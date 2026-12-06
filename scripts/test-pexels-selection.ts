// Offline check of the Pexels rendition choice: never upscale when a big enough file exists.
import assert from 'assert'
import { pickFileForVerticalFrame, verticalFillScale } from './lib/pexels-media'

const landscape = [
  { width: 640, height: 360, link: 'sd' },
  { width: 1280, height: 720, link: 'hd720' },
  { width: 1920, height: 1080, link: 'hd1080' },
  { width: 2560, height: 1440, link: 'qhd' },
  { width: 3840, height: 2160, link: 'uhd' }
]
// 1080p landscape would need a 1.78x blow-up; 4K covers the vertical frame without upscaling.
assert.strictEqual(pickFileForVerticalFrame(landscape)?.link, 'uhd')

const portrait = [
  { width: 540, height: 960, link: 'sd' },
  { width: 1080, height: 1920, link: 'fhd' },
  { width: 2160, height: 3840, link: 'uhd' }
]
// Smallest file that still covers 1080x1920 (no pointless 4K download).
assert.strictEqual(pickFileForVerticalFrame(portrait)?.link, 'fhd')

// Nothing covers the frame: take the largest available.
assert.strictEqual(pickFileForVerticalFrame([{ width: 720, height: 1280, link: 'a' }, { width: 360, height: 640, link: 'b' }])?.link, 'a')
assert.strictEqual(pickFileForVerticalFrame([]), null)
assert(verticalFillScale({ width: 1920, height: 1080 }) > 1.7)

console.log('Pexels rendition selection passed')
