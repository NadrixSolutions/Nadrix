// One-off: moves the posts and events already in Sanity onto the redesign's photos, and adds the
// home-page banners to events. Uses the same list as the seed (src/data/initial-content.json).
//   npm run update-images            (asks Sanity to log you in if needed)
// Only documents whose _id came from the seed are touched (post-<slug>, event-<id>). Each one's
// cover image (and an event's banner) is replaced; text and article bodies are left alone.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {getCliClient} from 'sanity/cli'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')
const content = JSON.parse(fs.readFileSync(path.join(root, 'src/data/initial-content.json'), 'utf8'))
const client = getCliClient({apiVersion: '2025-02-19'})

const uploads = new Map()
const upload = async (file) => {
  if (!uploads.has(file)) {
    const asset = await client.assets.upload('image', fs.createReadStream(path.join(root, 'public/assets/img', file)), {
      filename: file,
    })
    uploads.set(file, asset._id)
  }
  return uploads.get(file)
}
const image = async (file, alt) => ({_type: 'image', asset: {_type: 'reference', _ref: await upload(file)}, alt})

const jobs = [
  ...content.posts.map((p) => ({id: `post-${p.slug}`, set: async () => ({mainImage: await image(p.image, p.alt)})})),
  ...content.events.map((e) => ({
    id: `event-${e.id}`,
    set: async () => ({
      ...(e.image ? {image: await image(e.image, e.alt)} : {}),
      ...(e.banner ? {banner: await image(e.banner, e.bannerAlt)} : {}),
    }),
  })),
]

for (const job of jobs) {
  const exists = await client.getDocument(job.id)
  if (!exists) {
    console.log(`skip ${job.id} (not in the dataset)`)
    continue
  }
  const fields = await job.set()
  await client.patch(job.id).set(fields).commit()
  // An unpublished draft would bring the old image back when it's published, so update it too.
  if (await client.getDocument(`drafts.${job.id}`)) await client.patch(`drafts.${job.id}`).set(fields).commit()
  console.log(`updated ${job.id}`)
}
console.log('Done. Publishing in the Studio is not needed: these edits go to the published documents.')
