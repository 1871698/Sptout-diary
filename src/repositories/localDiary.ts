import type { Diary, Plan, Plant, PlanCareType } from '../domain/diary'
import { localPlantOwner } from '../domain/plants'

type StoredPlant = Partial<Plant> & Pick<Plant, 'id' | 'name'> & {
  species?: string
  planted?: string
  note?: string
  photo?: string
}
export const emptyDiary = (): Diary => ({ plants: [], plans: [], tasks: [], records: [], dark: false })

function migratePlant(plant: StoredPlant, timestamp: string): Plant {
  return {
    id: plant.id,
    userId: localPlantOwner,
    name: plant.name,
    scientificName: plant.scientificName ?? plant.species ?? '',
    category: plant.category ?? '',
    location: plant.location ?? '',
    coverImage: plant.coverImage ?? plant.photo ?? '',
    plantedAt: plant.plantedAt ?? plant.planted ?? '',
    createdAt: plant.createdAt ?? timestamp,
    updatedAt: plant.updatedAt ?? plant.createdAt ?? timestamp,
    notes: plant.notes ?? plant.note ?? '',
    archived: plant.archived ?? false,
    deletedAt: plant.deletedAt,
    light: plant.light ?? '',
  }
}

const storageKey = 'sprout-diary-v1'
type LegacyPlan = { plantId: string; type: PlanCareType | '健康观察'; days: number; due: string; reminder: string; enabled: boolean }
function migratePlan(plan: Plan | LegacyPlan, timestamp: string): Plan {
  if ('id' in plan) return plan
  return {
    id: 'legacy:' + plan.plantId, plantId: plan.plantId,
    careType: plan.type === '健康观察' ? '叶片检查' : plan.type,
    intervalDays: plan.days, nextDueAt: plan.due, reminderTime: plan.reminder,
    enabled: plan.enabled, createdAt: timestamp, updatedAt: timestamp,
  }
}
export function readDiary(): Diary {
  const stored = uni.getStorageSync(storageKey) as (Omit<Diary, 'plants' | 'plans' | 'tasks'> & { plants: StoredPlant[]; plans: (Plan | LegacyPlan)[]; tasks?: Diary['tasks'] }) | '' | undefined
  if (!stored) return emptyDiary()
  if (!Array.isArray(stored.plants) || !Array.isArray(stored.plans) || !Array.isArray(stored.records)) {
    throw new Error('Invalid local diary')
  }
  const timestamp = new Date().toISOString()
  return {
    ...stored, plants: stored.plants.map(plant => migratePlant(plant, timestamp)),
    plans: stored.plans.map(plan => migratePlan(plan, timestamp)),
    tasks: stored.tasks ?? [],
  }
}
export function writeDiary(next: Diary) {
  uni.setStorageSync(storageKey, next)
}
