// @ts-nocheck
import fs from 'fs'
import path from 'path'
import { execSync, spawnSync } from 'child_process'
import { ensureDir, hasUsableFile, safeFileName } from './video-utils'
import { runBoundedProcess } from './bounded-process'

function run(args: string[]) {
  const timeoutMs = Number(process.env.FFMPEG_TIMEOUT_MS || 300000)
  if (!Number.isFinite(timeoutMs) || timeoutMs < 1000) throw new Error('Invalid FFMPEG_TIMEOUT_MS')
  const started = Date.now()
  console.log('FFmpeg render started', { timeoutMs })
  try {
    runBoundedProcess('ffmpeg', args, timeoutMs)
  } catch (error: any) {
    throw new Error(`FFMPEG_RENDER_FAILED after ${Date.now() - started}ms: ${error.message}`)
  }
  console.log('FFmpeg render completed', { elapsedMs: Date.now() - started })
}

function shellEscapeText(value: string) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
}

function isImage(file: string) {
  return /\.(png|jpe?g|webp)$/i.test(file)
}

// ---------------------------------------------------------------------------
// Render quality settings
//
// Every scene is rendered once to an intermediate clip and then re-encoded with
// the overlays, and every platform re-encodes the upload again. Intermediates
// therefore use a near-lossless CRF so only the final encode costs quality.
// ---------------------------------------------------------------------------
const OUT_W = 1080
const OUT_H = 1920
const FPS = 30
// Lanczos with accurate rounding gives visibly sharper downscales/upscales than
// FFmpeg's default bicubic, especially on foliage, soil texture and label text.
const SCALE_FLAGS = 'flags=lanczos+accurate_rnd+full_chroma_int'
// Convert to TV-range BT.709 explicitly. Without this, photo/JPEG scenes are
// converted with the BT.601 matrix but played back as HD (BT.709), which
// shifts greens and skin tones.
const TO_BT709_YUV420 = 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'
const COLOR_TAGS = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
// Write the same BT.709 / limited-range flags straight into the H.264 stream.
// Encoder-side tags alone are dropped by some FFmpeg releases (seen with
// FFmpeg 8 on Ubuntu 26.04), and this also survives the -c:v copy audio mux.
const H264_BT709_BSF = ['-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0']

function envNumber(name: string, fallback: number, min: number, max: number) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value >= min && value <= max ? value : fallback
}

const INTERMEDIATE_CRF = envNumber('VIDEO_INTERMEDIATE_CRF', 12, 0, 30)
const FINAL_CRF = envNumber('VIDEO_CRF', 18, 10, 30)
const FINAL_PRESET = /^(ultrafast|superfast|veryfast|faster|fast|medium|slow|slower)$/.test(String(process.env.VIDEO_PRESET || ''))
  ? String(process.env.VIDEO_PRESET)
  : 'medium'
const AUDIO_LUFS = envNumber('AUDIO_TARGET_LUFS', -14, -24, -9)
const MUSIC_VOLUME = envNumber('MUSIC_VOLUME', 0.22, 0, 1)

const INTERMEDIATE_ENCODE = ['-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(INTERMEDIATE_CRF), '-pix_fmt', 'yuv420p', '-r', String(FPS), ...COLOR_TAGS]

// High profile, 2-second GOP and a bounded bitrate keep uploads inside every
// platform's recommended envelope while giving their transcoders a clean source.
const FINAL_ENCODE = [
  '-c:v', 'libx264', '-preset', FINAL_PRESET, '-crf', String(FINAL_CRF),
  '-profile:v', 'high', '-level:v', '4.2', '-maxrate', '12M', '-bufsize', '24M',
  '-g', String(FPS * 2), '-keyint_min', String(FPS), '-pix_fmt', 'yuv420p', '-r', String(FPS),
  ...COLOR_TAGS, ...H264_BT709_BSF, '-movflags', '+faststart'
]

function probeVideoSize(file: string): { width: number, height: number } {
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', file], { encoding: 'utf8', timeout: 30000 })
  try {
    const stream = JSON.parse(probe.stdout || '{}').streams?.[0] || {}
    return { width: Number(stream.width || 0), height: Number(stream.height || 0) }
  } catch {
    return { width: 0, height: 0 }
  }
}

// Footage that has to be enlarged to fill 1080x1920 gets a light sharpen to
// offset the softening; footage that is already large enough is left alone.
function upscaleSharpen(width: number, height: number) {
  if (!width || !height) return ''
  const factor = Math.max(OUT_W / width, OUT_H / height)
  if (factor <= 1.15) return ''
  const amount = factor > 2 ? 0.8 : 0.5
  return `unsharp=5:5:${amount}:5:5:0,`
}

function probeDuration(file: string): number {
  try {
    const out = execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${file}"`, { timeout: 30000 }).toString().trim()
    const n = Number(out)
    return Number.isFinite(n) && n > 0 ? n : 0
  } catch {
    return 0
  }
}

function inspectGreenFrame(buffer: Buffer) {
  let green = 0
  let pixels = 0
  let minLuma = 255
  let maxLuma = 0
  let minR = 255, maxR = 0
  let minG = 255, maxG = 0
  let minB = 255, maxB = 0
  let minDominance = 255, maxDominance = 0

  for (let i = 0; i + 2 < buffer.length; i += 3) {
    const r = buffer[i]
    const g = buffer[i + 1]
    const b = buffer[i + 2]
    const luma = (r + g + b) / 3
    minLuma = Math.min(minLuma, luma)
    maxLuma = Math.max(maxLuma, luma)
    pixels++
    const dominance = g - Math.max(r, b)
    if (g > r * 1.35 && g > b * 1.35 && dominance > 28) {
      green++
      minR = Math.min(minR, r); maxR = Math.max(maxR, r)
      minG = Math.min(minG, g); maxG = Math.max(maxG, g)
      minB = Math.min(minB, b); maxB = Math.max(maxB, b)
      minDominance = Math.min(minDominance, dominance)
      maxDominance = Math.max(maxDominance, dominance)
    }
  }

  const greenRatio = pixels ? green / pixels : 1
  const lumaRange = maxLuma - minLuma
  const greenColorRange = green ? Math.max(maxR - minR, maxG - minG, maxB - minB) : 255
  const dominanceRange = green ? maxDominance - minDominance : 255
  const flatWholeFrame = greenRatio >= 0.90 && lumaRange < 65
  const uniformBackdrop = greenRatio >= 0.70 && greenColorRange < 38 && dominanceRange < 28
  return { bad: flatWholeFrame || uniformBackdrop, greenRatio, lumaRange, greenColorRange, dominanceRange }
}

function sourceLooksLikeGreenPlaceholder(file: string, kind: string) {
  const duration = kind === 'video' ? probeDuration(file) : 0
  const sampleTimes = kind === 'video' && duration > 1
    ? [Math.min(0.4, duration * 0.10), duration * 0.35, duration * 0.65, Math.max(0, duration * 0.90 - 0.1)]
    : [0]

  for (const second of sampleTimes) {
    const args = ['-hide_banner', '-loglevel', 'error']
    if (kind === 'video') args.push('-ss', String(second))
    args.push('-i', file, '-frames:v', '1', '-vf', 'scale=24:24,format=rgb24', '-f', 'rawvideo', '-')
    const result = spawnSync('ffmpeg', args, { encoding: null, timeout: 30000, maxBuffer: 2 * 1024 * 1024 })
    if (result.status !== 0 || !Buffer.isBuffer(result.stdout) || result.stdout.length < 24 * 24 * 3) {
      throw new Error(`SCENE_MEDIA_INVALID: FFmpeg could not decode ${path.basename(file)}`)
    }
    const inspection = inspectGreenFrame(result.stdout)
    if (inspection.bad) {
      console.log('Compositor rejected green/placeholder scene source', {
        file: path.basename(file),
        second: Number(second.toFixed(2)),
        greenRatio: Number(inspection.greenRatio.toFixed(3)),
        greenColorRange: inspection.greenColorRange,
        dominanceRange: inspection.dominanceRange
      })
      return true
    }
  }
  return false
}

function validateSceneSource(file: string, kind: string) {
  if (!hasUsableFile(file)) throw new Error(`SCENE_MEDIA_INVALID: missing or empty file ${file}`)
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,pix_fmt', '-of', 'json', file], { encoding: 'utf8', timeout: 30000 })
  if (probe.status !== 0) throw new Error(`SCENE_MEDIA_INVALID: ffprobe failed for ${path.basename(file)}`)
  let stream: any = null
  try { stream = JSON.parse(probe.stdout || '{}').streams?.[0] } catch {}
  if (!stream || Number(stream.width || 0) < 100 || Number(stream.height || 0) < 100) {
    throw new Error(`SCENE_MEDIA_INVALID: unusable dimensions for ${path.basename(file)}`)
  }
  if (sourceLooksLikeGreenPlaceholder(file, kind)) {
    throw new Error(`SCENE_MEDIA_INVALID: green-screen placeholder detected in ${path.basename(file)}`)
  }
}

function makeSceneClip(file: string, index: number, seconds: number, kind: string, outputDir: string) {
  const duration = Math.max(3, Number(seconds || 5))
  if (!Number.isFinite(duration) || duration > 60) throw new Error('SCENE_DURATION_INVALID')
  console.log('Rendering scene', { index: index + 1, kind, seconds: duration })
  const frames = Math.ceil(duration * 30)
  const clip = path.resolve(outputDir, `scene-${Date.now()}-${index}.mp4`)
  const resolvedKind = kind || (isImage(file) ? 'photo' : 'video')
  validateSceneSource(file, resolvedKind)

  // zoompan snaps its crop window to whole input pixels, which makes Ken Burns
  // moves visibly shake at output resolution. Working on a 2x canvas halves
  // that step so moves render smoothly, and zoompan then downsamples to 1080p.
  const ZW = OUT_W * 2
  const ZH = OUT_H * 2

  if (resolvedKind === 'product') {
    run([
      ...['-y', '-nostdin', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2'],
      '-i', file,
      '-filter_complex',
        // Blur a small copy and enlarge it: same look as a full-size boxblur at a fraction of the cost.
        `[0:v]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=10:2,scale=${ZW}:${ZH}:flags=bicubic,eq=brightness=-0.05:saturation=0.9[bg];` +
        // Fit the product inside a 950x1500 (output-space) box so wide images never spill off-frame.
        `[0:v]scale=1900:3000:force_original_aspect_ratio=decrease:${SCALE_FLAGS}[fg];` +
        `[bg][fg]overlay=(W-w)/2:(H-h)/2,` +
        `zoompan=z='1+0.06*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${OUT_W}x${OUT_H}:fps=${FPS},` +
        TO_BT709_YUV420,
      ...INTERMEDIATE_ENCODE,
      '-frames:v', String(frames),
      clip
    ])
    return clip
  }

  if (resolvedKind === 'photo') {
    // Continuous linear moves for the whole scene (the old zoom stopped dead part-way through).
    const move = index % 3 === 0
      ? `zoompan=z='1+0.14*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
      : index % 3 === 1
        ? `zoompan=z='1.12':x='(iw-iw/zoom)*on/${frames}':y='ih/2-(ih/zoom/2)'`
        : `zoompan=z='1.12':x='(iw-iw/zoom)*(1-on/${frames})':y='ih/2-(ih/zoom/2)'`
    const { width, height } = probeVideoSize(file)
    run([
      ...['-y', '-nostdin', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2'],
      '-i', file,
      '-vf', `scale=${ZW}:${ZH}:force_original_aspect_ratio=increase:${SCALE_FLAGS},crop=${ZW}:${ZH},${move}:d=${frames}:s=${OUT_W}x${OUT_H}:fps=${FPS},${upscaleSharpen(width, height)}${TO_BT709_YUV420}`,
      ...INTERMEDIATE_ENCODE,
      '-frames:v', String(frames),
      clip
    ])
    return clip
  }

  const { width, height } = probeVideoSize(file)
  run([
    ...['-y', '-nostdin', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2'],
    '-fflags', '+genpts', '-err_detect', 'ignore_err',
    '-stream_loop', '-1', '-t', String(duration),
    '-i', file,
    '-vf', `fps=${FPS},scale=${OUT_W}:${OUT_H}:force_original_aspect_ratio=increase:${SCALE_FLAGS},crop=${OUT_W}:${OUT_H},setsar=1,${upscaleSharpen(width, height)}${TO_BT709_YUV420}`,
    ...INTERMEDIATE_ENCODE,
    clip
  ])
  return clip
}

function resolveMusicFile(): string {
  const direct = process.env.MUSIC_FILE
  if (direct && fs.existsSync(direct)) return direct
  const dir = process.env.MUSIC_DIR || path.resolve(process.cwd(), 'music')
  try {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir)
        .filter((x) => /\.(mp3|m4a|aac|wav|ogg)$/i.test(x))
        .sort()
      if (files.length) return path.resolve(dir, files[new Date().getDate() % files.length])
    }
  } catch {}
  return ''
}

function promoteRealScenes(scenes: any[]) {
  const real = scenes.filter((scene: any) => scene.kind !== 'product')
  if (scenes.length < 5 || real.length >= 4 || !real.length) return scenes

  const promoted = scenes.map((scene: any) => ({ ...scene }))
  let needed = 4 - real.length
  let donorIndex = 0

  // Preserve the final product/CTA card, but replace earlier static product
  // scenes with actual footage. The product itself remains visible because the
  // compositor overlays input.productImage over the real-world footage.
  for (let i = 0; i < promoted.length - 1 && needed > 0; i++) {
    if (promoted[i].kind !== 'product') continue
    const donor = real[donorIndex % real.length]
    donorIndex++
    promoted[i] = {
      ...donor,
      seconds: promoted[i].seconds,
      caption: promoted[i].caption,
      source: `${donor.source || 'real'}_promoted`,
      promotedFromProductScene: true
    }
    needed--
  }

  const realAfter = promoted.filter((scene: any) => scene.kind !== 'product').length
  console.log('Scene quality audit', {
    totalScenes: promoted.length,
    realScenesBefore: real.length,
    realScenesAfter: realAfter,
    productScenes: promoted.filter((scene: any) => scene.kind === 'product').length,
    promotedScenes: promoted.filter((scene: any) => scene.promotedFromProductScene).length
  })

  if (realAfter < 4) {
    throw new Error(`SCENE_QUALITY: only ${realAfter} real visual scenes available; require at least 4 before publishing`)
  }
  return promoted
}

// Timed scene captions sit inside the 9:16 safe zone shared by Reels, Shorts and
// Facebook Reels: below the top 14% (~270px) and above the bottom 35% (~670px)
// that platform UI covers. Box bottom = 1100 + 48 + 2*18 = 1184 < 1250.
const SCENE_CAPTION_Y = Number(process.env.SCENE_CAPTION_Y || 1100)

export async function composeVerticalAd(input: any) {
  const outputDir = path.resolve(process.cwd(), 'output')
  ensureDir(outputDir)

  let scenes = Array.isArray(input.scenes) ? input.scenes.filter((s: any) => s && s.file) : []
  if (!scenes.length) {
    const files = input.sceneFiles || []
    if (!files.length) throw new Error('No scene files provided to compositor')
    const durations = input.sceneDurations || []
    const productImage = input.productImage || ''
    scenes = files.map((file: string, i: number) => ({
      file,
      seconds: durations[i] || input.sceneSeconds || 5,
      kind: (productImage && file === productImage) ? 'product' : (isImage(file) ? 'photo' : 'video')
    }))
  }
  scenes = scenes.filter((scene: any) => hasUsableFile(scene.file))
  if (!scenes.length) throw new Error('No usable scene files provided to compositor')
  scenes = promoteRealScenes(scenes)

  const FONT_CANDIDATES = [
    process.env.DRAWTEXT_FONT || '',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
  ]
  const fontPath = FONT_CANDIDATES.find((f) => f && fs.existsSync(f)) || ''
  const FONT = fontPath ? `fontfile='${fontPath}':` : ''

  const voiceoverFile = input.voiceoverFile && fs.existsSync(input.voiceoverFile) ? input.voiceoverFile : ''
  const voiceDur = voiceoverFile ? probeDuration(voiceoverFile) : 0
  scenes = scenes.map((s: any) => ({ ...s, seconds: Math.max(3, Number(s.seconds || 5)) }))
  let scenesTotal = scenes.reduce((sum: number, s: any) => sum + s.seconds, 0)
  if (voiceDur > scenesTotal + 0.3) {
    const extra = voiceDur - scenesTotal + 0.4
    scenes[scenes.length - 1].seconds += extra
    scenesTotal += extra
  }

  const sceneClips = scenes.map((s: any, i: number) => makeSceneClip(s.file, i, s.seconds, s.kind, outputDir))
  const concatList = path.resolve(outputDir, `concat-${Date.now()}.txt`)
  fs.writeFileSync(concatList, sceneClips.map((f: string) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8')

  const inputs: string[] = ['-f', 'concat', '-safe', '0', '-i', concatList]
  const chains: string[] = []
  let vlabel = '0:v'
  let nextInput = 1

  if (input.productImage && fs.existsSync(input.productImage)) {
    inputs.push('-loop', '1', '-framerate', '30', '-t', scenesTotal.toFixed(3), '-i', input.productImage)
    chains.push(`[${nextInput}:v]scale=360:-1:${SCALE_FLAGS}:out_color_matrix=bt709,format=yuva420p[prod]`)
    chains.push(`[${vlabel}][prod]overlay=42:H-h-78:shortest=1:eof_action=endall:enable='between(t,1,999)'[vwm]`)
    vlabel = 'vwm'
    nextInput++
  }
  // Keep the website visible throughout, inside the shared vertical-video safe area.
  if (input.websiteText) {
    const tf = path.resolve(outputDir, `website-${Date.now()}.txt`)
    fs.writeFileSync(tf, String(input.websiteText), 'utf8')
    chains.push(`[${vlabel}]drawtext=textfile='${tf}':${FONT}fontcolor=white:fontsize=44:borderw=2:bordercolor=black:x=(w-text_w)/2:y=310:box=1:boxcolor=black@0.65:boxborderw=16[vwebsite]`)
    vlabel = 'vwebsite'
  }
  if (input.overlayText) {
    const tf = path.resolve(outputDir, `ovl-${Date.now()}.txt`)
    fs.writeFileSync(tf, String(input.overlayText), 'utf8')
    chains.push(`[${vlabel}]drawtext=textfile='${tf}':${FONT}fontcolor=white:fontsize=42:borderw=4:bordercolor=black:x=40:y=90:box=1:boxcolor=black@0.35:boxborderw=18[vov]`)
    vlabel = 'vov'
  }
  if (input.captionText) {
    const tf = path.resolve(outputDir, `cap-${Date.now()}.txt`)
    fs.writeFileSync(tf, String(input.captionText), 'utf8')
    chains.push(`[${vlabel}]drawtext=textfile='${tf}':${FONT}fontcolor=white:fontsize=52:borderw=4:bordercolor=black:x=(w-text_w)/2:y=h-260:box=1:boxcolor=black@0.25:boxborderw=18[vcap]`)
    vlabel = 'vcap'
  }

  if (input.timedSceneCaptions) {
    let elapsed = 0
    for (const [index, scene] of scenes.entries()) {
      const start = elapsed
      elapsed += scene.seconds
      const caption = String(scene.caption || '').trim()
      if (!caption) continue
      const tf = path.resolve(outputDir, `scene-caption-${Date.now()}-${index}.txt`)
      fs.writeFileSync(tf, caption, 'utf8')
      const nextLabel = `vscene${index}`
      chains.push(`[${vlabel}]drawtext=textfile='${tf}':${FONT}fontcolor=white:fontsize=48:borderw=4:bordercolor=black:x=(w-text_w)/2:y=${SCENE_CAPTION_Y}:box=1:boxcolor=black@0.35:boxborderw=18:enable='gte(t,${start.toFixed(3)})*lt(t,${elapsed.toFixed(3)})'[${nextLabel}]`)
      vlabel = nextLabel
    }
  }

  const composed = path.resolve(outputDir, `composed-${Date.now()}.mp4`)
  const QUALITY = ['-t', scenesTotal.toFixed(3), '-an', ...FINAL_ENCODE]
  console.log('Final encode settings', { crf: FINAL_CRF, preset: FINAL_PRESET, intermediateCrf: INTERMEDIATE_CRF, audioLufs: AUDIO_LUFS })
  if (chains.length) {
    run([...['-y', '-nostdin', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2'], ...inputs, '-filter_complex', chains.join(';'), '-map', `[${vlabel}]`, ...QUALITY, composed])
  } else {
    run([...['-y', '-nostdin', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2'], '-f', 'concat', '-safe', '0', '-i', concatList, ...QUALITY, composed])
  }

  const vDur = probeDuration(composed) || scenesTotal
  const musicFile = resolveMusicFile()
  let working = composed

  if (voiceoverFile || musicFile) {
    const out = path.resolve(outputDir, `final-${Date.now()}.mp4`)
    const t = vDur.toFixed(2)
    // Short-form platforms play back around -14 LUFS. The old mix used amix's
    // default normalisation, which halved the narration whenever music was
    // present, so videos landed ~8 dB quieter than other Reels/Shorts.
    // Master the whole mix to the target loudness and fade the last 0.4 s so
    // the clip never ends on a click.
    const fadeStart = Math.max(0, vDur - 0.4).toFixed(2)
    const master = `loudnorm=I=${AUDIO_LUFS}:TP=-1.5:LRA=11,aresample=48000,afade=t=out:st=${fadeStart}:d=0.4`
    const prep = (label: string) => `aresample=48000,aformat=channel_layouts=stereo,apad,atrim=0:${t},asetpts=N/SR/TB${label ? `[${label}]` : ''}`
    let filter = ''
    const audioInputs: string[] = ['-i', working]
    if (voiceoverFile && musicFile) {
      audioInputs.push('-i', voiceoverFile, '-stream_loop', '-1', '-i', musicFile)
      // Music ducks under the narration (sidechain) and swells back in the gaps.
      filter = `[1:a]${prep('')},asplit=2[vo][vokey];` +
        `[2:a]volume=${MUSIC_VOLUME},${prep('mu')};` +
        `[mu][vokey]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[duck];` +
        `[vo][duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,${master}[a]`
    } else if (voiceoverFile) {
      audioInputs.push('-i', voiceoverFile)
      filter = `[1:a]${prep('')},${master}[a]`
    } else {
      audioInputs.push('-stream_loop', '-1', '-i', musicFile)
      filter = `[1:a]${prep('')},${master}[a]`
    }
    run([...['-y', '-nostdin', '-loglevel', 'error', '-filter_threads', '2', '-filter_complex_threads', '2'], ...audioInputs, '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', ...H264_BT709_BSF, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', out])
    working = out
  }

  const finalOutput = path.resolve(outputDir, `${safeFileName(input.outputName || 'vertical-ad', 'mp4')}`)
  fs.copyFileSync(working, finalOutput)
  return finalOutput
}
