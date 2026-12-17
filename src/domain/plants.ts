import { dayKey, type Plant } from './diary'

export const localPlantOwner = 'local-device'

export function validatePlant(plant: Pick<Plant, 'name' | 'plantedAt'>, today = dayKey()) {
  if (!plant.name.trim()) return '请填写植物名称'
  const value = plant.plantedAt
  if (!value) return ''
  const date = new Date(value + 'T12:00:00')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) ||
      dayKey(date) !== value || value > today) return '请选择有效的种植日期'
  return ''
}

export function filterPlants(plants: Plant[], archived: boolean, search = '', location = '') {
  const query = search.trim().toLowerCase()
  return plants.filter(plant => !plant.deletedAt && plant.archived === archived &&
    (!location || plant.location === location) &&
    [plant.name, plant.scientificName, plant.category].some(text => text.toLowerCase().includes(query)))
}
