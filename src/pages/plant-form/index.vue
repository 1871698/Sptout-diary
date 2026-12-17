<template>
  <view class="sprout-theme sprout-page sheet" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <text v-if="diary.initialLoading" class="muted">正在读取云端数据…</text>
    <template v-else>
    <text class="sprout-page-title">{{ editing ? '编辑植物' : '添加植物' }}</text>
    <EmptyState v-if="diary.loadError || missing" :title="diary.loadError ? '无法读取档案' : '找不到这株植物'"
      state="error" :action-label="diary.loadError ? '重试' : '返回'" @action="recover" />
    <template v-else>
    <PlantPhoto :src="form.coverImage" ratio="cover" />
    <view class="row">
      <CareActionButton :label="form.coverImage ? '更换封面' : '选择封面'" variant="secondary"
        :loading="uploading" loading-label="正在保存封面…" @press="chooseCover" />
      <CareActionButton v-if="coverError && pendingCover" label="重试保存封面" variant="secondary" :disabled="uploading" @press="persistCover" />
      <CareActionButton v-if="coverError && pendingCover" label="放弃这次更换" variant="secondary"
        @press="pendingCover = ''; coverError = ''; formError = ''" />
    </view>
    <text v-if="coverError" class="form-error" aria-live="polite">{{ coverError }}</text>
    <view v-for="field in fields" :key="field.key" class="field">
      <text>{{ field.label }}</text>
      <input v-model="form[field.key]" :maxlength="field.key === 'notes' ? 200 : 60" />
    </view>
    <view class="field">
      <text>种植日期</text>
      <picker mode="date" :end="dayKey()" :value="form.plantedAt || dayKey()" @change="changeDate"><view>{{ form.plantedAt || '选择日期' }}</view></picker>
    </view>
    <view v-if="!editing" class="row"><text>创建土壤检查计划</text><switch :checked="withPlan" @change="togglePlan" /></view>
    <text v-if="withPlan" class="muted">每 7 天检查一次，首次检查为今天。</text>
    <text v-if="formError" class="form-error" aria-live="polite">{{ formError }}</text>
    <view class="row">
      <CareActionButton label="保存植物" :loading="saved || diary.saving" :disabled="uploading" @press="save" />
      <CareActionButton label="取消" variant="secondary" :disabled="uploading || saved" @press="back" />
    </view>
    </template>
    </template>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../../stores/diary'
import { reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { dayKey, newId, type Plant } from '../../domain/diary'
import { photoSaveMessage, saveDiaryPhoto } from '../../services/navigation'
import { newPlan } from '../../services/careTasks'
import { localPlantOwner, validatePlant } from '../../domain/plants'
import EmptyState from '../../components/EmptyState.vue'
import PlantPhoto from '../../components/PlantPhoto.vue'
import CareActionButton from '../../components/CareActionButton.vue'
const form = reactive<Plant>({
  id: newId(), userId: localPlantOwner, name: '', scientificName: '', category: '', location: '',
  plantedAt: '', light: '', notes: '', coverImage: '', createdAt: '', updatedAt: '', archived: false,
})
const fields = [
  { key: 'name', label: '名称（必填）' }, { key: 'scientificName', label: '学名' },
  { key: 'category', label: '分类' }, { key: 'location', label: '位置' },
  { key: 'light', label: '光照' }, { key: 'notes', label: '备注' },
] as const
const editing = ref(false)
const withPlan = ref(false)
const saved = ref(false)
const requestedId = ref('')
const missing = ref(false)
const uploading = ref(false)
const coverError = ref('')
const formError = ref('')
const pendingCover = ref('')
onLoad(query => {
  requestedId.value = query?.id || ''
  loadPlant()
})
function loadPlant() {
  if (!requestedId.value || diary.loadError || diary.loading) return
  const existing = diary.data.plants.find(item => item.id === requestedId.value && !item.deletedAt)
  missing.value = !existing
  if (existing) { Object.assign(form, existing); editing.value = true }
}
async function recover() {
  if (missing.value && !diary.loadError) { back(); return }
  await diary.reload()
  loadPlant()
}
function chooseCover() {
  uploading.value = true
  coverError.value = ''
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    success(result) {
      pendingCover.value = result.tempFilePaths[0]
      persistCover()
    },
    fail(error) {
      uploading.value = false
      if (!error.errMsg.includes('cancel')) coverError.value = '无法选取照片，请重新选择'
      else if (pendingCover.value) coverError.value = '封面尚未保存，可重试'
    },
  })
}
async function persistCover() {
  if (!pendingCover.value) { uploading.value = false; return }
  uploading.value = true
  coverError.value = ''
  try {
    form.coverImage = await saveDiaryPhoto(pendingCover.value)
    pendingCover.value = ''
  } catch (error) {
    coverError.value = photoSaveMessage(error)
  } finally {
    uploading.value = false
  }
}
function changeDate(event: { detail: { value: string } }) { form.plantedAt = event.detail.value }
function togglePlan(event: Event) { withPlan.value = (event as CustomEvent<{ value: boolean }>).detail.value }
function back() { uni.navigateBack() }
async function save() {
  if (saved.value || uploading.value) return
  formError.value = validatePlant(form)
  if (formError.value) return
  if (pendingCover.value) {
    formError.value = '请先重试保存封面，或放弃这次封面更换'
    return
  }
  const plan = withPlan.value ? newPlan(form.id) : undefined
  if (await diary.savePlant({ ...form, location: form.location.trim() }, plan)) {
    saved.value = true
    uni.showToast({ title: '已保存档案', icon: 'success' })
    back()
  } else {
    formError.value = '档案保存失败，已保留填写内容，请重试'
  }
}
const diary = useDiary()
watch(() => diary.loading, loading => {
  if (!loading && !editing.value) loadPlant()
})
</script>
<style scoped>
.form-error { color: var(--sprout-error); }
</style>
