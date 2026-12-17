<template>
  <view class="sheet">
    <text class="sprout-page-title">{{ type }}</text>
    <view v-if="!task && !fixed" class="field">
      <text>类型</text>
      <picker :range="careTypes" @change="chooseType"><view>{{ type }}</view></picker>
    </view>
    <view v-if="type === '自定义任务' && !task" class="field"><text>任务名称</text><input v-model="customTitle" maxlength="60" /></view>
    <view class="field">
      <text>{{ type === '成长照片' ? '拍摄日期' : '日期' }}</text>
      <picker mode="date" :value="date" :end="dayKey()" @change="date = $event.detail.value"><view>{{ date }}</view></picker>
    </view>
    <view class="field">
      <text>时间</text>
      <picker mode="time" :value="time" @change="time = $event.detail.value"><view>{{ time }}</view></picker>
    </view>
    <view v-if="type === '土壤检查'" class="field">
      <text>检查结果</text>
      <picker :range="results" @change="result = results[Number($event.detail.value)]"><view>{{ result || '选择检查结果' }}</view></picker>
    </view>
    <view v-if="type === '健康观察'" class="field">
      <text>叶片、土壤与虫害迹象</text>
      <input v-model="observation" placeholder="例如叶片发黄，土壤仍湿" />
    </view>
    <view v-if="type === '成长照片'" class="field"><text>高度（厘米，选填）</text><input v-model="height" type="digit" /></view>
    <view v-if="type === '成长照片'" class="field"><text>叶片数（选填）</text><input v-model="leaves" type="number" /></view>
    <view class="field"><text>{{ type === '成长照片' ? '观察笔记' : '备注' }}</text><textarea v-model="note" maxlength="300" /></view>
    <PlantPhoto v-if="photo" :src="photo" ratio="cover" />
    <CareActionButton :label="photo ? '更换照片' : '添加照片'" variant="secondary"  :loading="uploading" loading-label="正在保存照片…" @press="choosePhoto" />
    <text v-if="photoError" class="muted">{{ photoError }}</text>
    <view v-if="photoError && pendingPhoto" class="row">
      <CareActionButton label="重试保存照片" variant="secondary" :disabled="uploading" @press="persistPhoto" />
      <CareActionButton label="放弃本次照片" variant="secondary" :disabled="uploading" @press="discardPhoto" />
    </view>
    <view class="row"><CareActionButton label="保存记录" :loading="saved || diary.saving" :disabled="uploading" @press="save" /><CareActionButton label="取消" variant="secondary" @press="back" /></view>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../stores/diary'
import { ref, watch } from 'vue'
import { validCareDay } from '../services/careTasks'
import { careTypes, dayKey, newId, type CareType } from '../domain/diary'
import { growthError } from '../services/careTimeline'
import { photoSaveMessage, saveDiaryPhoto } from '../services/navigation'
import PlantPhoto from './PlantPhoto.vue'
import CareActionButton from './CareActionButton.vue'
const diary = useDiary()
const props = defineProps<{ mode?: 'observation'; query?: Record<string, string | undefined> }>()
const id = ref('')
const entryId = newId()
const customTitle = ref('')
const task = ref('')
const fixed = ref(false)
const type = ref<CareType>('浇水')
const date = ref(dayKey())
const time = ref(new Date().toTimeString().slice(0, 5))
const note = ref('')
const photo = ref('')
const height = ref('')
const leaves = ref('')
const pendingPhoto = ref('')
const photoError = ref('')
const uploading = ref(false)

function choosePhoto() {
  uploading.value = true
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    success(result) {
      pendingPhoto.value = result.tempFilePaths[0] || ''
      if (pendingPhoto.value) persistPhoto()
      else { uploading.value = false; photoError.value = '未取得照片，请重新选择' }
    },
    fail(error) {
      uploading.value = false
      if (!error.errMsg.includes('cancel')) photoError.value = '照片选择失败，请重试'
    },
  })
}
function discardPhoto() {
  pendingPhoto.value = ''
  photoError.value = ''
}
async function persistPhoto() {
  uploading.value = true
  photoError.value = ''
  try {
    photo.value = await saveDiaryPhoto(pendingPhoto.value)
    discardPhoto()
  } catch (error) {
    photoError.value = photoSaveMessage(error)
  } finally {
    uploading.value = false
  }
}
const result = ref('')
const observation = ref('')
const saved = ref(false)
const results = ['土壤干燥', '土壤仍湿，暂缓浇水', '其他']
watch(() => props.query, query => {
  if (!query) return
  id.value = query?.id || ''
  const plan = diary.openTasks.find(item => item.id === query?.task && item.plantId === id.value)
  if (query?.task && !plan) { uni.showToast({ title: '任务已更新', icon: 'none' }); back(); return }
  if (plan) { task.value = plan.id; type.value = plan.careType; customTitle.value = plan.customTitle ?? '' }
  if (props.mode === 'observation') { type.value = '健康观察'; fixed.value = true }
  if (query?.kind === 'growth') { type.value = '成长照片'; fixed.value = true }
}, { immediate: true })
function chooseType(event: { detail: { value: string | number } }) {
  type.value = careTypes[Number(event.detail.value)]
}
function back() { uni.navigateBack() }
async function save() {
  if (saved.value || uploading.value || !diary.activePlants.some(item => item.id === id.value)) return
  const growth = type.value === '成长照片' ? {
    heightCm: height.value.trim() ? Number(height.value) : undefined,
    leafCount: leaves.value.trim() ? Number(leaves.value) : undefined,
  } : {}
  const growthMessage = type.value === '成长照片' ? growthError({ photo: photo.value, ...growth }) : ''
  const message = pendingPhoto.value ? '请重试保存照片，或放弃本次选图'
    : growthMessage ? growthMessage
    : type.value === '自定义任务' && !customTitle.value.trim() ? '请填写任务名称'
    : type.value === '土壤检查' && !result.value ? '请选择检查结果'
    : type.value === '健康观察' && !observation.value.trim() && !note.value.trim() && !photo.value ? '请填写或拍摄观察内容'
    : !validCareDay(date.value) || date.value > dayKey() || (date.value === dayKey() && time.value > new Date().toTimeString().slice(0, 5)) ? '请选择实际发生时间' : ''
  if (message) { uni.showToast({ title: message, icon: 'none' }); return }
  const details = [type.value === '土壤检查' ? result.value : '', type.value === '健康观察' ? observation.value.trim() : '', note.value.trim()].filter(Boolean).join(' · ')
  if (await diary.addRecord({ ...growth, id: entryId, customTitle: type.value === '自定义任务' ? customTitle.value.trim() : undefined, plantId: id.value, type: type.value, date: date.value, time: time.value, note: details, photo: photo.value, taskId: task.value || undefined, checkResult: type.value === '土壤检查' ? result.value : undefined })) {
    saved.value = true
    uni.showToast({ title: diary.mode === 'cloud' ? '已保存到云端' : '已保存到本地', icon: 'success' })
    back()
  } else {
    uni.showToast({ title: '记录未保存，请检查日期或任务状态', icon: 'none' })
  }
}
</script>
