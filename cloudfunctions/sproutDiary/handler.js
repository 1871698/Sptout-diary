const { createHash } = require('node:crypto')

const fields = {
  plants: 'id name scientificName category location coverImage plantedAt createdAt updatedAt notes archived deletedAt light',
  care_plans: 'id plantId careType customTitle intervalDays nextDueAt reminderTime enabled createdAt updatedAt',
  care_tasks: 'id planId plantId careType customTitle scheduledAt dueAt reminderTime status resolvedAt',
  care_records: 'id plantId type date time note photo taskId customTitle checkResult heightCm leafCount',
  health_observations: 'id plantId type date time note photo taskId customTitle checkResult',
}
const validId = value => typeof value === 'string' && /^[A-Za-z0-9:_-]{1,100}$/.test(value)
const key = (owner, id) => createHash('sha256').update(JSON.stringify([owner, id])).digest('hex').slice(0, 32)
const maxPhoto = 384 * 1024
const booleans = new Set(['enabled', 'archived'])
const numbers = new Set(['intervalDays', 'heightCm', 'leafCount'])
const own = (object, property) => Object.prototype.hasOwnProperty.call(object, property)

function fail(code) {
  throw Object.assign(new Error(code), { publicCode: code })
}

async function document(ref) {
  const { data } = await ref.get()
  return data ?? null
}

function imageType(buffer) {
  if (buffer.length >= 4 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255 &&
      buffer[buffer.length - 2] === 255 && buffer[buffer.length - 1] === 217) return 'jpg'
  if (buffer.length >= 33 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
      buffer.toString('ascii', 12, 16) === 'IHDR' && buffer.toString('ascii', buffer.length - 8, buffer.length - 4) === 'IEND') return 'png'
  if (buffer.length >= 20 && buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.readUInt32LE(4) === buffer.length - 8 && buffer.toString('ascii', 8, 12) === 'WEBP' &&
      ['VP8 ', 'VP8L', 'VP8X'].includes(buffer.toString('ascii', 12, 16))) return 'webp'
}

function sanitize(collection, value, id) {
  if (!value || value.id !== id) fail('INVALID_DATA')
  const row = {}
  for (const field of fields[collection].split(' ')) {
    if (!own(value, field)) continue
    const item = value[field]
    const valid = booleans.has(field) ? typeof item === 'boolean'
      : numbers.has(field) ? Number.isFinite(item)
      : typeof item === 'string' && item.length <= 1024
    if (!valid) fail('INVALID_DATA')
    row[field] = item
  }
  if (collection === 'plants' ? !row.name?.trim() : !validId(row.plantId)) fail('INVALID_DATA')
  if (collection === 'care_tasks' && !validId(row.planId)) fail('INVALID_DATA')
  if (row.taskId && !validId(row.taskId)) fail('INVALID_DATA')
  if (collection === 'health_observations' && row.type !== '健康观察') fail('INVALID_DATA')
  if (collection === 'care_records' && row.type === '健康观察') fail('INVALID_DATA')
  return row
}

function createHandler(cloud) {
  const db = cloud.database({ throwOnNotFound: false })

  return async function handle(event = {}) {
    try {
      const { OPENID: owner } = cloud.getWXContext()
      if (!owner) fail('UNAUTHORIZED')
      const ref = (database, collection, id) => database.collection(collection).doc(key(owner, id))
      const settingsRef = ref(db, 'user_settings', 'settings')
      const settings = () => document(settingsRef)
      async function owned(database, collection, id) {
        if (!validId(id)) fail('INVALID_DATA')
        const row = await document(ref(database, collection, id))
        if (row && row.owner !== owner) fail('NOT_FOUND')
        return row
      }

      if (event.action === 'settings') {
        const row = await settings()
        if (row && row.owner !== owner) fail('NOT_FOUND')
        return { ok: true, revision: row?.revision ?? 0, dark: row?.dark ?? false }
      }

      if (event.action === 'list') {
        if (!own(fields, event.collection)) fail('INVALID_DATA')
        const where = { owner }
        if (event.plantId !== undefined) {
          if (event.collection === 'plants' || !validId(event.plantId)) fail('INVALID_DATA')
          where.plantId = event.plantId
        }
        if (event.cursor !== undefined) {
          if (typeof event.cursor !== 'string' || !/^[a-f0-9]{32}$/.test(event.cursor)) fail('INVALID_DATA')
          where._id = db.command.gt(event.cursor)
        }
        const { data } = await db.collection(event.collection).where(where).orderBy('_id', 'asc').limit(50).get()
        return { ok: true, rows: data.map(({ owner: ignored, _id, ...row }) =>
          event.collection === 'plants' ? { ...row, userId: owner } : row),
          cursor: data.length === 50 ? data[data.length - 1]._id : undefined }
      }

      if (event.action === 'get') {
        if (!own(fields, event.collection)) fail('INVALID_DATA')
        const found = await owned(db, event.collection, event.id)
        if (!found) fail('NOT_FOUND')
        const { owner: ignored, _id, ...row } = found
        return { ok: true, row }
      }

      if (event.action === 'photoUpload') {
        if (typeof event.base64 !== 'string' || event.base64.length > maxPhoto * 4 / 3 ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(event.base64)) fail('IMAGE_LIMIT')
        const bytes = Buffer.from(event.base64, 'base64')
        if (bytes.length > maxPhoto) fail('IMAGE_LIMIT')
        const type = imageType(bytes)
        if (!type) fail('IMAGE_TYPE')
        const id = createHash('sha256').update(bytes).digest('hex')
        if (!await owned(db, 'plant_photos', id)) {
          const result = await cloud.uploadFile({ cloudPath: 'sprout/' + key(owner, id) + '.' + type, fileContent: bytes })
          await ref(db, 'plant_photos', id).set({ data: { id, owner, fileID: result.fileID, type, size: bytes.length } })
        }
        return { ok: true, photo: 'sprout-photo:' + id }
      }

      if (event.action === 'photoRead') {
        const row = await owned(db, 'plant_photos', event.id)
        if (!row) fail('NOT_FOUND')
        const result = await cloud.downloadFile({ fileID: row.fileID })
        return { ok: true, base64: result.fileContent.toString('base64'), type: row.type }
      }

      if (event.action !== 'commit' || !validId(event.operationId) || !Number.isSafeInteger(event.revision) ||
          event.revision < 0 || typeof event.dark !== 'boolean' || !Array.isArray(event.changes) ||
          event.changes.length > 40) fail('INVALID_DATA')
      const changes = new Map()
      for (const change of event.changes) {
        if (!change || !own(fields, change.collection) || !validId(change.id)) fail('INVALID_DATA')
        const address = change.collection + '/' + change.id
        if (changes.has(address)) fail('INVALID_DATA')
        if (!['create', 'update', 'remove'].includes(change.mode) ||
            (change.mode === 'remove') !== (change.row === null)) fail('INVALID_DATA')
        const row = change.row === null ? null : sanitize(change.collection, change.row, change.id)
        changes.set(address, { ...change, row })
      }
      const transaction = await db.runTransaction(async tx => {
        const current = await owned(tx, 'user_settings', 'settings')
        const revision = current?.revision ?? 0
        if (current?.operationId === event.operationId) return { revision }
        if (event.revision !== revision) return { conflict: true }
        for (const { collection, id, row, mode } of changes.values()) {
          const existing = await owned(tx, collection, id)
          if ((mode === 'create') === Boolean(existing)) return { missing: true }
          if (row?.plantId) {
            const change = changes.get('plants/' + row.plantId)
            const plant = change ? change.row : await owned(tx, 'plants', row.plantId)
            if (!plant) return { missing: true }
          }
          if (row?.planId) {
            const change = changes.get('care_plans/' + row.planId)
            const plan = change ? change.row : await owned(tx, 'care_plans', row.planId)
            if (!plan || plan.plantId !== row.plantId) return { missing: true }
          }
          if (row?.taskId) {
            const change = changes.get('care_tasks/' + row.taskId)
            const task = change ? change.row : await owned(tx, 'care_tasks', row.taskId)
            if (!task || task.plantId !== row.plantId || task.status !== 'completed') return { missing: true }
          }
          for (const image of [row?.coverImage, row?.photo].filter(Boolean)) {
            if (!/^sprout-photo:[a-f0-9]{64}$/.test(image) ||
                !await owned(tx, 'plant_photos', image.slice('sprout-photo:'.length))) return { missing: true }
          }
        }
        for (const { collection, id, row } of changes.values()) {
          const target = ref(tx, collection, id)
          if (row) await target.set({ data: { ...row, owner } })
          else await target.remove()
        }
        await ref(tx, 'user_settings', 'settings').set({
          data: { owner, revision: revision + 1, operationId: event.operationId, dark: event.dark },
        })
        return { revision: revision + 1 }
      })
      const result = transaction.result ?? transaction
      if (result.conflict) fail('CONFLICT')
      if (result.missing) fail('NOT_FOUND')
      if (!Number.isSafeInteger(result.revision)) fail('SERVICE_ERROR')
      return { ok: true, revision: result.revision }
    } catch (error) {
      return { ok: false, code: error.publicCode || 'SERVICE_ERROR' }
    }
  }
}
module.exports = { createHandler }
