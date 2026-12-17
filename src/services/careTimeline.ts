import { careTypes, dayKey, type CareEntry, type CareTask, type Diary } from '../domain/diary'

export const timelineFilters = ['全部记录', '新增植物', ...careTypes] as const
export type TimelineFilter = typeof timelineFilters[number]

export function monthView(year: number, month: number, delta = 0) {
  const first = new Date(year, month + delta, 1)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  return {
    year: first.getFullYear(), month: first.getMonth(), firstDay: dayKey(first),
    offset: (first.getDay() + 6) % 7,
    days: Array.from({ length: last.getDate() }, (_, index) =>
      dayKey(new Date(first.getFullYear(), first.getMonth(), index + 1))),
  }
}

export function timeline(data: Diary, options: {
  plantId?: string; day?: string; filter?: TimelineFilter; taskOnly?: boolean
} = {}) {
  const plants = new Map(data.plants.map(plant => [plant.id, plant]))
  const include = (plantId: string, date: string, type: TimelineFilter) =>
    (!options.plantId || options.plantId === plantId) && (!options.day || options.day === date) &&
    (!options.filter || options.filter === '全部记录' || options.filter === type)
  const title = (name: string, plantId: string) =>
    options.plantId ? name : (plants.get(plantId)?.name || '植物') + ' · ' + name
  const events = data.records.filter(entry =>
    (!options.taskOnly || !!entry.taskId) && include(entry.plantId, entry.date, entry.type))
    .map(entry => {
      const measurements = [
        entry.heightCm === undefined ? '' : '高度 ' + entry.heightCm + ' cm',
        entry.leafCount === undefined ? '' : '叶片 ' + entry.leafCount + ' 片',
      ]
      return {
        ...entry, id: 'record:' + entry.id, eventType: entry.type,
        title: title(entry.customTitle || entry.type, entry.plantId),
        note: [...measurements, entry.note].filter(Boolean).join(' · '),
        dateLabel: options.day ? entry.time : entry.date + ' ' + entry.time,
      }
    })
  const added = options.taskOnly ? [] : data.plants.flatMap(plant => {
    const created = new Date(plant.createdAt)
    if (!Number.isFinite(created.getTime())) return []
    const date = dayKey(created)
    if (!include(plant.id, date, '新增植物')) return []
    const time = created.toTimeString().slice(0, 5)
    return [{
      id: 'plant:' + plant.id, plantId: plant.id, eventType: '新增植物' as const,
      title: title('新增植物', plant.id), date, time, note: '', photo: '',
      dateLabel: options.day ? time : date + ' ' + time,
    }]
  })
  return [...events, ...added].sort((a, b) =>
    (b.date + b.time).localeCompare(a.date + a.time) || a.id.localeCompare(b.id))
}

export function calendarMarks(data: Diary, openTasks: CareTask[]) {
  return {
    pending: new Set(openTasks.map(task => task.dueAt)),
    completed: new Set(data.records.filter(entry => entry.taskId).map(entry => entry.date)),
    recorded: new Set(timeline(data).filter(event => !('taskId' in event && event.taskId)).map(event => event.date)),
  }
}

export function growthError(entry: Pick<CareEntry, 'photo' | 'heightCm' | 'leafCount'>) {
  if (!entry.photo) return '请选择成长照片'
  if (entry.heightCm !== undefined && (!Number.isFinite(entry.heightCm) || entry.heightCm <= 0)) return '请输入大于 0 的高度'
  if (entry.leafCount !== undefined && (!Number.isSafeInteger(entry.leafCount) || entry.leafCount < 0)) return '请输入非负整数叶片数'
  return ''
}
