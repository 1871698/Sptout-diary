<template>
  <view class="sprout-theme sprout-page sheet" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <text v-if="diary.initialLoading" class="muted">正在读取云端数据…</text>
    <template v-else>
    <text class="sprout-page-title">养护计划</text>
    <view class="field"><text>类型</text><picker :range="types" @change="form.careType = types[Number($event.detail.value)]"><view>{{ form.careType }}</view></picker></view>
    <view v-if="form.careType === '自定义任务'" class="field"><text>任务名称</text><input v-model="form.customTitle" maxlength="60" /></view>
    <view class="field"><text>周期（天）</text><input v-model="days" type="number" /></view>
    <view class="field"><text>下次日期</text><picker mode="date" :value="form.nextDueAt" @change="form.nextDueAt = $event.detail.value"><view>{{ form.nextDueAt }}</view></picker></view>
    <view class="field"><text>提醒时间</text><picker mode="time" :value="form.reminderTime" @change="form.reminderTime = $event.detail.value"><view>{{ form.reminderTime }}</view></picker></view>
    <view class="row"><text>启用计划</text><switch :checked="form.enabled" @change="toggleEnabled" /></view>
    <view class="row"><CareActionButton label="保存计划" :loading="saved || diary.saving" @press="save" /><CareActionButton label="取消" variant="secondary" @press="back" /></view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../../stores/diary'
import { reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { newPlan } from '../../services/careTasks'
import { careTypes, type PlanCareType } from '../../domain/diary'
import CareActionButton from '../../components/CareActionButton.vue'
const types = careTypes.filter((item): item is PlanCareType => item !== '成长照片' && item !== '健康观察')
const form = reactive(newPlan(''))
const days = ref('7')
const saved = ref(false)
const planId = ref('')
let initialized = false
function loadPlan() {
  if (initialized || diary.loading || diary.loadError) return
  if (!form.plantId) return
  const plan = diary.data.plans.find(item => item.id === planId.value && item.plantId === form.plantId)
  if (plan) { Object.assign(form, plan); days.value = String(plan.intervalDays) }
  initialized = true
}
onLoad(query => {
  form.plantId = query?.id || ''
  planId.value = query?.plan || ''
  loadPlan()
})
function toggleEnabled(event: Event) { form.enabled = (event as CustomEvent<{ value: boolean }>).detail.value }
function back() { uni.navigateBack() }
async function save() {
  const count = Number(days.value)
  if (!diary.activePlants.some(item => item.id === form.plantId)) return
  if (!Number.isInteger(count) || count < 1 || count > 365) {
    uni.showToast({ title: '请输入 1–365 天的整数周期', icon: 'none' }); return
  }
  if (form.careType === '自定义任务' && !form.customTitle?.trim()) {
    uni.showToast({ title: '请填写任务名称', icon: 'none' }); return
  }
  if (await diary.savePlan({ ...form, intervalDays: count, customTitle: form.careType === '自定义任务' ? form.customTitle?.trim() : undefined })) { saved.value = true; back() }
}
const diary = useDiary()
watch(() => diary.loading, loading => { if (!loading) loadPlan() })
</script>
