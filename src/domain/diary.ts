export const careTypes = ['土壤检查', '浇水', '施肥', '修剪', '换盆', '叶片检查', '病虫害观察', '自定义任务', '健康观察', '成长照片'] as const
export type CareType = typeof careTypes[number]
export interface Plant {
  id: string
  name: string
  userId: string
  scientificName: string
  category: string
  location: string
  coverImage: string
  plantedAt: string
  createdAt: string
  updatedAt: string
  notes: string
  archived: boolean
  deletedAt?: string
  light: string
}
export type PlanCareType = Exclude<CareType, '健康观察' | '成长照片'>
export interface Plan {
  id: string
  plantId: string
  careType: PlanCareType
  customTitle?: string
  intervalDays: number
  nextDueAt: string
  reminderTime: string
  enabled: boolean
  createdAt: string
  updatedAt: string
}
export interface CareTask {
  id: string
  planId: string
  plantId: string
  careType: PlanCareType
  customTitle?: string
  scheduledAt: string
  dueAt: string
  reminderTime: string
  status: 'pending' | 'completed' | 'skipped' | 'postponed'
  resolvedAt?: string
}
export interface CareEntry {
  id: string
  plantId: string
  type: CareType
  date: string
  time: string
  note: string
  photo: string
  taskId?: string
  customTitle?: string
  checkResult?: string
  heightCm?: number
  leafCount?: number
}
export interface Diary {
  plants: Plant[]
  plans: Plan[]
  tasks: CareTask[]
  records: CareEntry[]
  dark: boolean
}
export function dayKey(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}
export function addDays(day: string, count: number) {
  const [year, month, date] = day.split('-').map(Number)
  return dayKey(new Date(year, month - 1, date + count))
}
export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
}
