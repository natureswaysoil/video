import axios from 'axios'
import { Storage } from '@google-cloud/storage'
import { google } from 'googleapis'
import { appendFileSync } from 'fs'
import { postToFacebook } from '../src/facebook'
import { postToYouTube } from '../src/youtube'
import { loadSecretToEnv } from '../src/secret-manager'

const site = 'https://farmvoicerecords.com'
const guides = [
  ['records', 'Field records', 'See how FarmVoice handles field records and pesticide documentation.'],
  ['fields', 'Farm fields', 'Walk through the field tools in FarmVoice Records.'],
  ['team', 'Team and GPS time', 'See how a farm crew records time in FarmVoice.'],
  ['quickbooks', 'QuickBooks', 'Walk through the QuickBooks section of FarmVoice Records.'],
  ['h2a', 'H-2A records', 'See how FarmVoice organizes H-2A records.'],
  ['housing', 'H-2A housing', 'Walk through housing records in FarmVoice.'],
]

async function credential(...names: string[]) {
  for (const key of names) if (process.env[key]) return process.env[key]!
  for (const key of names) if (await loadSecretToEnv(key)) return process.env[key]!
  throw new Error('Missing ' + names.join(' or '))
}

function verifyBrand(name?: string | null) {
  const brand = (name || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!['natureswaysoil', 'natureswaysoilllc', 'natureswaysoilvermicompostllc'].includes(brand)) {
    throw new Error('Authenticated destination does not match Nature’s Way Soil: ' + name)
  }
}

async function run() {
  const platform = process.env.FARMVOICE_PLATFORM
  if (platform !== 'facebook' && platform !== 'youtube') throw new Error('Unknown platform')
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date())
  const day = (Date.parse(date) - Date.UTC(2026, 11, 2)) / 86400000
  if (!Number.isInteger(day) || day < 0) throw new Error('Invalid rotation date')
  const [slug, title, description] = guides[day % guides.length]
  const marker = 'FarmVoice Records | ' + title + ' | ' + date
  const caption = marker + '\n\n' + description + '\n' + site
  const media = site + '/videos/farmvoice-' + slug + '.mp4'
  const page = await axios.get<string>(site, {timeout: 20000})
  if (!page.data.includes('/videos/farmvoice-' + slug + '.mp4')) throw new Error('Video absent from official guide player')
  const probe = await axios.get(media, {headers: {Range: 'bytes=0-15'}, responseType:'stream', timeout:20000})
  let signature = Buffer.alloc(0)
  for await (const chunk of probe.data) {
    signature = Buffer.concat([signature, Buffer.from(chunk)])
    if (signature.length >= 12) break
  }
  if (signature.toString('ascii', 4, 8) !== 'ftyp') throw new Error('Guide is not an MP4')
  let publish: () => Promise<string>
  let existing: string | undefined
  if (platform === 'youtube') {
    const id = await credential('YOUTUBE_CLIENT_ID','YT_CLIENT_ID')
    const secret = await credential('YOUTUBE_CLIENT_SECRET','YT_CLIENT_SECRET')
    const token = await credential('YOUTUBE_REFRESH_TOKEN','YT_REFRESH_TOKEN')
    const auth = new google.auth.OAuth2(id,secret)
    auth.setCredentials({refresh_token:token})
    const api = google.youtube({version:'v3', auth})
    const {data} = await api.channels.list({part:['snippet','contentDetails'], mine:true})
    const channel = data.items?.[0]
    verifyBrand(channel?.snippet?.title)
    const playlistId = channel?.contentDetails?.relatedPlaylists?.uploads
    if (!playlistId) throw new Error('Cannot read channel uploads')
    const recent = await api.playlistItems.list({part:['snippet'], playlistId, maxResults:50})
    const match = recent.data.items?.find(item => item.snippet?.description?.includes(marker))
    const videoId = match?.snippet?.resourceId?.videoId
    if (videoId) existing = 'https://www.youtube.com/watch?v=' + videoId
    publish = async () => 'https://www.youtube.com/watch?v=' + await postToYouTube(media, caption, id, secret, token, 'public', 0, marker)
  } else {
    const id = await credential('FACEBOOK_PAGE_ID','FB_PAGE_ID')
    const token = await credential('FACEBOOK_PAGE_ACCESS_TOKEN','FB_PAGE_ACCESS_TOKEN','FACEBOOK_ACCESS_TOKEN')
    const graph = axios.create({baseURL:'https://graph.facebook.com', headers:{Authorization:'Bearer ' + token},timeout:20000})
    const me = await graph.get('/me',{params:{fields:'id,name'}})
    if (String(me.data.id) !== id) throw new Error('Token does not identify configured Facebook Page')
    verifyBrand(me.data.name)
    const recent = await graph.get('/' + id + '/videos',{params:{fields:'id,description,permalink_url',limit:50}})
    if (!Array.isArray(recent.data.data)) throw new Error('Cannot read Page videos')
    const match = recent.data.data.find((video: {description?:string}) => video.description?.includes(marker))
    if (match) existing = 'https://www.facebook.com/watch/?v=' + match.id
    publish = async () => {
      const videoId = await postToFacebook(media, caption, token, id, 0)
      if (!videoId) throw new Error('Facebook returned no video ID')
      return 'https://www.facebook.com/watch/?v=' + videoId
    }
  }
  const summary = (text:string) => {
    console.log(text)
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n')
  }
  if (existing) return summary('Already uploaded: ' + existing)
  if (process.env.FARMVOICE_CHECK_ONLY === 'true') return summary('Verified guide, account and readable uploads: ' + platform)
  const slot = new Storage().bucket('natureswaysoil-social-videos').file('farmvoice/slots/' + platform + '/' + date + '.json')
  await slot.save(JSON.stringify({marker,run:process.env.GITHUB_RUN_ID}),{preconditionOpts:{ifGenerationMatch:0}})
  const url = await publish()
  summary('Upload receipt: ' + url)
  await slot.save(JSON.stringify({marker,url,run:process.env.GITHUB_RUN_ID}))
}

run().catch(error => {
  // API client error objects may contain authorization headers.
  console.error('FarmVoice posting stopped:', error.response?.data?.error?.message || error.message)
  process.exitCode = 1
})
