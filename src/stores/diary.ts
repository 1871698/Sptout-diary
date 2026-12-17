import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { dayKey, type CareEntry, type Diary, type Plan, type Plant } from '../domain/diary'
import { availableTasks, generateTasks, isOpen, resolveTask, validCareDay } from '../services/careTasks'
import { growthError } from '../services/careTimeline'
import { filterPlants, localPlantOwner, validatePlant } from '../domain/plants'
import { cloudConfigured, CloudDiaryError, readCloudDiary, writeCloudDiary } from '../repositories/cloudDiary'
import { emptyDiary, readDiary, writeDiary } from '../repositories/localDiary'

export const useDiary = defineStore('diary', () => {
  const data = ref(emptyDiary())
  const loadError = ref(false)
  const loading = ref(false)
  const saving = ref(false)
  const cloudLoaded = ref(false)
  const initialLoading = computed(() => loading.value && !cloudLoaded.value)
  const mode = cloudConfigured ? 'cloud' : 'local'
  let revision = 0
  function reload() {
    if (loading.value || saving.value) return
    if (cloudConfigured) return reloadCloud()
    try {
      const next = readDiary()
      const tasks = generateTasks(next)
      if (tasks !== next.tasks) writeDiary({ ...next, tasks })
      data.value = { ...next, tasks }
      loadError.value = false
    } catch {
      loadError.value = true
    }
  }
  async function reloadCloud() {
    loading.value = true
    try {
      const snapshot = await readCloudDiary()
      const tasks = generateTasks(snapshot.data)
      const next = { ...snapshot.data, tasks }
      revision = await writeCloudDiary(snapshot.data, next, snapshot.revision)
      data.value = next
      cloudLoaded.value = true
      loadError.value = false
    } catch {
      loadError.value = true
    } finally {
      loading.value = false
    }
  }
  reload()
  const activePlants = computed(() => filterPlants(data.value.plants, false))
  const archivedPlants = computed(() => filterPlants(data.value.plants, true))
  function commit(patch: Partial<Diary>) {
    if (saving.value || loading.value) return false
    if (loadError.value) {
      uni.showToast({ title: '请重试读取档案后再保存', icon: 'none' })
      return false
    }
    try {
      const next = { ...data.value, ...patch }
      next.tasks = generateTasks(next)
      if (cloudConfigured) return commitCloud(next)
      writeDiary(next)
      data.value = next
      return true
    } catch {
      uni.showToast({ title: '本地保存失败，请重试', icon: 'none' })
      return false
    }
  }
  async function commitCloud(next: Diary) {
    saving.value = true
    try {
      revision = await writeCloudDiary(data.value, next, revision)
      data.value = next
      return true
    } catch (error) {
      const conflict = error instanceof CloudDiaryError && error.code === 'CONFLICT'
      uni.showToast({ title: conflict ? '数据已在其他设备更新，请重试' : '云端保存失败，请重试', icon: 'none' })
      if (conflict) {
        saving.value = false
        await reloadCloud()
      }
      return false
    } finally {
      saving.value = false
    }
  }
  function savePlant(plant: Plant, plan?: Plan) {
    const error = validatePlant(plant)
    if (error) {
      uni.showToast({ title: error, icon: 'none' })
      return false
    }
    const existing = data.value.plants.find(item => item.id === plant.id)
    if (existing?.deletedAt || (plan && (plan.plantId !== plant.id || existing?.archived))) return false
    const timestamp = new Date().toISOString()
    const next = {
      ...plant,
      name: plant.name.trim(),
      userId: existing?.userId ?? (cloudConfigured ? '' : localPlantOwner),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      archived: existing?.archived ?? false,
      deletedAt: undefined,
    }
    return commit({
      plants: existing
        ? data.value.plants.map(item => item.id === next.id ? next : item)
        : [...data.value.plants, next],
      ...(plan ? { plans: [...data.value.plans.filter(item => item.plantId !== plant.id), plan] } : {}),
    })
  }
  function setPlantState(id: string, action: 'archive' | 'restore' | 'delete') {
    const plant = data.value.plants.find(item => item.id === id && !item.deletedAt)
    if (!plant) return false
    const timestamp = new Date().toISOString()
    return commit({
      plants: data.value.plants.map(item => item.id === id
        ? { ...item, archived: action !== 'restore', deletedAt: action === 'delete' ? timestamp : undefined, updatedAt: timestamp }
        : item),
      // Archive suspends task visibility while keeping the schedule available for restoration.
      // Deletion removes the schedule and keeps the plant tombstone for existing history.
      plans: action === 'delete' ? data.value.plans.filter(plan => plan.plantId !== id) : data.value.plans,
    })
  }
  const openTasks = computed(() => availableTasks(data.value))
  function savePlan(plan: Plan) {
    if (!activePlants.value.some(plant => plant.id === plan.plantId)) return false
    const previous = data.value.plans.find(item => item.id === plan.id)
    if (previous && previous.plantId !== plan.plantId) return false
    if (!Number.isInteger(plan.intervalDays) || plan.intervalDays < 1 || plan.intervalDays > 365 ||
        !validCareDay(plan.nextDueAt) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(plan.reminderTime) ||
        (plan.careType === '自定义任务' && !plan.customTitle?.trim())) return false
    const next = { ...plan, updatedAt: new Date().toISOString() }
    const rescheduled = previous?.nextDueAt !== plan.nextDueAt
    return commit({
      plans: [...data.value.plans.filter(item => item.id !== plan.id), next],
      tasks: data.value.tasks.map(task => task.planId === plan.id && isOpen(task) ? {
        ...task, careType: plan.careType, customTitle: plan.customTitle, reminderTime: plan.reminderTime,
        ...(rescheduled ? { scheduledAt: plan.nextDueAt, dueAt: plan.nextDueAt, status: 'pending' as const } : {}),
      } : task),
    })
  }
  function addRecord(entry: CareEntry) {
    if (!activePlants.value.some(plant => plant.id === entry.plantId)) return false
    if (data.value.records.some(item => item.id === entry.id || (entry.taskId && item.taskId === entry.taskId))) return true
    if (entry.type === '成长照片' && growthError(entry)) return false
    if (!validCareDay(entry.date) || entry.date > dayKey() ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time)) return false
    if (entry.taskId) {
      const patch = resolveTask(data.value, entry.taskId, 'completed', { entry })
      return !!patch && commit(patch)
    }
    return commit({ records: [entry, ...data.value.records] })
  }
  function changeTask(id: string, action: 'skipped' | 'postponed', dueAt?: string) {
    const patch = resolveTask(data.value, id, action, { dueAt })
    return !!patch && commit(patch)
  }
  return { data, loadError, loading, initialLoading, saving, mode, reload, activePlants, archivedPlants, openTasks, commit, savePlant, setPlantState, savePlan, addRecord, changeTask }
})
