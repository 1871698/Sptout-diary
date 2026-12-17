import type { CareEntry, Diary } from '../domain/diary'
import { newId } from '../domain/diary'
import { cloudEnvironmentId } from '../config/cloud'

const environment = cloudEnvironmentId.trim()
export const cloudConfigured = Boolean(environment)
const functionName = 'sproutDiary'
const photoPrefix = 'sprout-photo:'

interface CloudApi {
  init(options: { env: string }): void
  callFunction(options: { name: string; data: object }): Promise<{ result: unknown }>
}
interface WechatFiles {
  readFile(options: { filePath: string; encoding: 'base64'; success(result: { data: string }): void; fail(error: unknown): void }): void
  writeFile(options: { filePath: string; data: string; encoding: 'base64'; success(): void; fail(error: unknown): void }): void
}
declare const wx: {
  cloud?: CloudApi
  env: { USER_DATA_PATH: string }
  getFileSystemManager(): WechatFiles
}

export class CloudDiaryError extends Error {
  constructor(public readonly code: string) { super(code) }
}
let initialized = false
async function call<T>(data: object): Promise<T> {
  if (typeof wx === 'undefined' || !wx.cloud) throw new CloudDiaryError('UNAVAILABLE')
  if (!initialized) {
    wx.cloud.init({ env: environment })
    initialized = true
  }
  const response = await wx.cloud.callFunction({ name: functionName, data })
  const result = response.result as (T & { ok?: boolean; code?: string }) | undefined
  if (!result?.ok) throw new CloudDiaryError(result?.code || 'SERVICE_ERROR')
  return result
}

type Collection = 'plants' | 'care_plans' | 'care_tasks' | 'care_records' | 'health_observations'
interface Settings { revision: number; dark: boolean }
interface Row { id: string }
type Change = { collection: Collection; id: string; mode: 'create' | 'update' | 'remove'; row: Row | null }

export async function listCloudPage<T>(collection: Collection, cursor?: string, plantId?: string) {
  return call<{ rows: T[]; cursor?: string }>({ action: 'list', collection, cursor, plantId })
}
async function listAll<T>(collection: Collection): Promise<T[]> {
  const rows: T[] = []
  let cursor: string | undefined
  do {
    const page = await listCloudPage<T>(collection, cursor)
    rows.push(...page.rows)
    cursor = page.cursor
  } while (cursor)
  return rows
}

export async function readCloudDiary() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const settings = await call<Settings>({ action: 'settings' })
    const [plants, plans, tasks, records, observations] = await Promise.all([
      listAll<Diary['plants'][number]>('plants'), listAll<Diary['plans'][number]>('care_plans'),
      listAll<Diary['tasks'][number]>('care_tasks'), listAll<CareEntry>('care_records'),
      listAll<CareEntry>('health_observations'),
    ])
    const finalSettings = await call<Settings>({ action: 'settings' })
    if (settings.revision === finalSettings.revision) {
      return { revision: settings.revision, data: { plants, plans, tasks, records: [...records, ...observations], dark: settings.dark } }
    }
  }
  throw new CloudDiaryError('CONFLICT')
}

function collections(data: Diary): Record<Collection, Row[]> {
  return {
    plants: data.plants, care_plans: data.plans, care_tasks: data.tasks,
    care_records: data.records.filter(record => record.type !== '健康观察'),
    health_observations: data.records.filter(record => record.type === '健康观察'),
  }
}
export function cloudChanges(previous: Diary, next: Diary): Change[] {
  const before = collections(previous)
  const after = collections(next)
  const changes: Change[] = []
  for (const collection of Object.keys(before) as Collection[]) {
    const oldRows = new Map(before[collection].map(row => [row.id, row]))
    for (const row of after[collection]) {
      const old = oldRows.get(row.id)
      if (JSON.stringify(old) !== JSON.stringify(row)) {
        changes.push({ collection, id: row.id, mode: old ? 'update' : 'create', row })
      }
      oldRows.delete(row.id)
    }
    for (const id of oldRows.keys()) changes.push({ collection, id, mode: 'remove', row: null })
  }
  return changes
}
export async function writeCloudDiary(previous: Diary, next: Diary, revision: number) {
  const changes = cloudChanges(previous, next)
  if (!changes.length && previous.dark === next.dark) return revision
  const request = JSON.parse(JSON.stringify({ action: 'commit', revision, operationId: newId(), changes, dark: next.dark }))
  try {
    return (await call<Settings>(request)).revision
  } catch (error) {
    if (error instanceof CloudDiaryError) throw error
    // A network retry uses the same operation identifier.
    return (await call<Settings>(request)).revision
  }
}

export function isCloudPhoto(photo: string) { return photo.startsWith(photoPrefix) }

export async function uploadCloudPhoto(path: string) {
  const base64 = await new Promise<string>((resolve, reject) =>
    wx.getFileSystemManager().readFile({ filePath: path, encoding: 'base64', success: result => resolve(result.data), fail: reject }))
  if (base64.length > 512 * 1024) throw new CloudDiaryError('IMAGE_LIMIT')
  return (await call<{ photo: string }>({ action: 'photoUpload', base64 })).photo
}

const pendingPhotos = new Map<string, Promise<string>>()
export function resolvePhoto(photo: string): Promise<string> {
  if (!isCloudPhoto(photo)) return Promise.resolve(photo)
  const pending = pendingPhotos.get(photo)
  if (pending) return pending
  const id = photo.slice(photoPrefix.length)
  const download = call<{ base64: string; type: string }>({ action: 'photoRead', id }).then(result =>
    new Promise<string>((resolve, reject) => {
      const path = wx.env.USER_DATA_PATH + '/sprout-' + id + '.' + result.type
      wx.getFileSystemManager().writeFile({
        filePath: path, data: result.base64, encoding: 'base64', success: () => resolve(path), fail: reject,
      })
    })).finally(() => { pendingPhotos.delete(photo) })
  pendingPhotos.set(photo, download)
  return download
}
