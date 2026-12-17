const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createHandler } = require('../cloudfunctions/sproutDiary/handler')

function harness() {
  let owner = ''
  let rows = new Map()
  const files = new Map()
  const database = store => ({
    command: { gt: value => ({ gt: value }) },
    collection(collection) {
      return {
        doc(id) {
          const key = collection + '/' + id
          return {
            async get() { return { data: store.get(key) } },
            async set({ data }) { store.set(key, { ...data, _id: id }) },
            async remove() { store.delete(key) },
          }
        },
        where(where) {
          return { orderBy() { return { limit(size) { return {
            async get() {
              const data = [...store].filter(([key, row]) =>
                key.startsWith(collection + '/') &&
                Object.entries(where).every(([field, value]) => value?.gt ? row[field] > value.gt : row[field] === value))
                .map(([, row]) => row).sort((a, b) => a._id.localeCompare(b._id)).slice(0, size)
              return { data }
            },
          } } } } }
        },
      }
    },
  })
  const db = database(rows)
  db.runTransaction = async fn => {
    const staged = new Map(rows)
    const result = await fn(database(staged))
    rows.clear()
    for (const [id, row] of staged) rows.set(id, row)
    return { result }
  }
  const handler = createHandler({
    database: () => db,
    getWXContext: () => ({ OPENID: owner }),
    async uploadFile({ cloudPath, fileContent }) {
      const fileID = 'cloud://test/' + cloudPath
      files.set(fileID, fileContent)
      return { fileID }
    },
    async downloadFile({ fileID }) { return { fileContent: files.get(fileID) } },
  })
  return { files, call(as, event) { owner = as; return handler(event) } }
}
const change = (collection, id, mode, row = null) => ({ collection, id, mode, row })
const plant = (id, name = '绿萝') => ({ id, name, userId: 'B', owner: 'B' })
const commit = (changes, revision = 0, operationId = 'operation') =>
  ({ action: 'commit', changes, revision, operationId, dark: false })
const notFound = { ok: false, code: 'NOT_FOUND' }

test('trusted identity scopes reads, writes, deletes and cross-account references', async () => {
  const { call } = harness()
  assert.equal((await call('', { action: 'settings', OPENID: 'B' })).code, 'UNAUTHORIZED')
  assert.equal((await call('B', commit([change('plants', 'b', 'create', plant('b'))]))).revision, 1)
  assert.equal((await call('A', { action: 'list', collection: 'plants', owner: 'B', userId: 'B' })).rows.length, 0)
  assert.deepEqual(await call('A', { action: 'get', collection: 'plants', id: 'b', userId: 'B' }), notFound)
  assert.deepEqual(await call('A', commit([change('plants', 'b', 'update', plant('b', '被修改'))])), notFound)
  assert.deepEqual(await call('A', commit([change('plants', 'b', 'remove')])), notFound)
  assert.deepEqual(await call('A', commit([change('care_plans', 'link', 'create', { id: 'link', plantId: 'b' })])), notFound)
  assert.equal((await call('B', { action: 'get', collection: 'plants', id: 'b' })).row.name, '绿萝')
  assert.equal((await call('A', commit([change('plants', 'a', 'create', plant('a'))]))).revision, 1)
  assert.equal((await call('A', { action: 'list', collection: 'plants' })).rows[0].userId, 'A')
})

test('transaction handles retries, stale revisions and failed multi-collection updates', async () => {
  const { call } = harness()
  const request = commit([change('plants', 'p', 'create', plant('p'))])
  assert.deepEqual(await call('A', request), { ok: true, revision: 1 })
  assert.deepEqual(await call('A', request), { ok: true, revision: 1 })
  assert.equal((await call('A', commit([], 0, 'stale'))).code, 'CONFLICT')
  const updates = [
    change('plants', 'p', 'update', plant('p', '不能部分成功')),
    change('care_plans', 'bad', 'create', { id: 'bad', plantId: 'not-mine' }),
  ]
  assert.deepEqual(await call('A', commit(updates, 1, 'bad')), notFound)
  assert.equal((await call('A', { action: 'get', collection: 'plants', id: 'p' })).row.name, '绿萝')
  assert.equal((await call('A', { action: 'settings' })).revision, 1)
})

test('photo bytes are limited, non-images denied and photo reads scoped to uploader', async () => {
  const { call, files } = harness()
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aUUAAAAASUVORK5CYII='
  assert.equal((await call('A', { action: 'photoUpload', base64: 'A'.repeat(524289) })).code, 'IMAGE_LIMIT')
  assert.equal((await call('A', { action: 'photoUpload', base64: 'YWJjZA==' })).code, 'IMAGE_TYPE')
  const uploaded = await call('B', { action: 'photoUpload', base64: png })
  assert.equal(uploaded.ok, true)
  assert.deepEqual(await call('B', { action: 'photoUpload', base64: png }), uploaded)
  assert.equal(files.size, 1)
  const read = { action: 'photoRead', id: uploaded.photo.split(':')[1] }
  assert.deepEqual(await call('A', read), notFound)
  assert.equal((await call('B', read)).base64, png)
  const foreignPhoto = { ...plant('a'), coverImage: uploaded.photo }
  assert.deepEqual(await call('A', commit([change('plants', 'a', 'create', foreignPhoto)])), notFound)
})

test('list cursor is stable, scoped and optionally restricted by plant', async () => {
  const { call } = harness()
  for (let batch = 0; batch < 2; batch++) {
    const changes = Array.from({ length: 30 }, (_, n) => {
      const id = 'p-' + batch + '-' + n
      return change('plants', id, 'create', plant(id))
    })
    assert.equal((await call('A', commit(changes, batch, 'batch-' + batch))).ok, true)
  }
  const first = await call('A', { action: 'list', collection: 'plants' })
  const second = await call('A', { action: 'list', collection: 'plants', cursor: first.cursor })
  assert.equal(first.rows.length, 50)
  assert.equal(second.rows.length, 10)
  assert.equal(new Set([...first.rows, ...second.rows].map(row => row.id)).size, 60)
  const record = { id: 'r', plantId: 'p-0-0', type: '健康观察' }
  assert.equal((await call('A', commit([change('health_observations', 'r', 'create', record)], 2, 'observe'))).ok, true)
  assert.equal((await call('A', { action: 'list', collection: 'health_observations', plantId: 'p-0-0' })).rows.length, 1)
  assert.equal((await call('A', { action: 'list', collection: 'health_observations', plantId: 'p-0-1' })).rows.length, 0)
})
