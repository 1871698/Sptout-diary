import { addDays, dayKey, newId, type CareEntry, type CareTask, type Diary, type Plan } from '../domain/diary'

export function validCareDay(value: string) {
  const date = new Date(value + 'T12:00:00')
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(date.getTime()) && dayKey(date) === value
}

export function newPlan(plantId: string, now = new Date()): Plan {
  const timestamp = now.toISOString()
  return {
    id: newId(), plantId, careType: '土壤检查', intervalDays: 7, nextDueAt: dayKey(now),
    reminderTime: '09:00', enabled: true, createdAt: timestamp, updatedAt: timestamp,
  }
}

export function isOpen(task: CareTask) {
  return task.status === 'pending' || task.status === 'postponed'
}

export function taskDisplayStatus(task: CareTask, today = dayKey()) {
  return isOpen(task) && task.dueAt < today ? 'overdue' : task.status
}

export function availableTasks(data: Diary) {
  const enabled = new Set(data.plans.filter(plan => plan.enabled).map(plan => plan.id))
  const plants = new Set(data.plants.filter(plant => !plant.archived && !plant.deletedAt).map(plant => plant.id))
  return data.tasks.filter(task => isOpen(task) && enabled.has(task.planId) && plants.has(task.plantId))
}

export function generateTasks(data: Diary): CareTask[] {
  const open = new Set(data.tasks.filter(isOpen).map(task => task.planId))
  const active = new Set(data.plants.filter(plant => !plant.archived && !plant.deletedAt).map(plant => plant.id))
  const generated = data.plans.filter(plan => plan.enabled && active.has(plan.plantId) && !open.has(plan.id))
    .map((plan): CareTask => ({
      id: newId(), planId: plan.id, plantId: plan.plantId, careType: plan.careType,
      customTitle: plan.customTitle, scheduledAt: plan.nextDueAt, dueAt: plan.nextDueAt,
      reminderTime: plan.reminderTime, status: 'pending',
    }))
  return generated.length ? [...data.tasks, ...generated] : data.tasks
}

export function nextCycleDate(actualDay: string, intervalDays: number) {
  return addDays(actualDay, intervalDays)
}

export function resolveTask(
  data: Diary, id: string, action: 'completed' | 'skipped' | 'postponed',
  options: { entry?: CareEntry; dueAt?: string; now?: Date } = {},
): Partial<Diary> | undefined {
  const task = availableTasks(data).find(item => item.id === id)
  if (!task) return
  const now = options.now ?? new Date()
  const today = dayKey(now)
  const plan = data.plans.find(item => item.id === task.planId)!
  const { entry, dueAt } = options
  if (action === 'postponed' && (!dueAt || !validCareDay(dueAt) || dueAt <= today || dueAt <= task.dueAt)) return
  if (action === 'completed' && (!entry || entry.plantId !== task.plantId || entry.type !== task.careType ||
      !validCareDay(entry.date) || entry.date > today ||
      (entry.date < task.scheduledAt && entry.date !== today) ||
      (task.careType === '土壤检查' && !entry.checkResult?.trim()))) return
  const nextDueAt = action === 'postponed' ? dueAt! : nextCycleDate(entry?.date ?? today, plan.intervalDays)
  const timestamp = now.toISOString()
  return {
    plans: data.plans.map(item => item.id === plan.id ? { ...item, nextDueAt, updatedAt: timestamp } : item),
    tasks: data.tasks.map(item => item.id === id ? {
      ...item, status: action, dueAt: action === 'postponed' ? nextDueAt : item.dueAt,
      resolvedAt: action === 'postponed' ? undefined : timestamp,
    } : item),
    ...(entry ? { records: [{ ...entry, taskId: id, customTitle: task.customTitle }, ...data.records] } : {}),
  }
}
