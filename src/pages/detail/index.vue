<template>
  <view class="sprout-theme sprout-page sheet" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <text v-if="diary.initialLoading" class="muted">正在读取云端数据…</text>
    <template v-else>
    <EmptyState v-if="diary.loadError" title="无法读取植物档案" state="error" action-label="重试" @action="diary.reload" />
    <EmptyState v-else-if="!plant" title="找不到这株植物" />
    <view v-else class="sheet">
      <PlantPhoto :src="plant.coverImage" :alt="plant.name" ratio="cover" />
      <SectionHeader :title="plant.name" :description="plant.scientificName" action-label="编辑" @action="openPage('plant-form', id)" />
      <view class="panel sheet">
        <StatusBadge v-if="plant.archived" label="已归档" />
        <text>分类 {{ plant.category || '未填写' }}</text>
        <text>位置 {{ plant.location || '未填写' }}</text>
        <text>种植日期 {{ plant.plantedAt || '未填写' }}</text>
        <text>光照 {{ plant.light || '未填写' }}</text>
        <text v-if="plant.notes">{{ plant.notes }}</text>
        <text v-if="plant.archived">养护计划已暂停</text>
        <view v-else v-for="plan in plans" :key="plan.id" class="sheet">
          <text>{{ plan.customTitle || plan.careType }} · {{ plan.enabled ? plan.nextDueAt + ' ' + plan.reminderTime : '已暂停' }}</text>
          <view class="row">
            <CareActionButton label="编辑计划" variant="secondary" @press="openPage('plan', id, '&plan=' + encodeURIComponent(plan.id))" />
            <CareActionButton v-if="plan.enabled && taskFor(plan.id)" label="完成任务" @press="complete(plan.id)" />
          </view>
        </view>
      </view>
      <view v-if="!plant.archived" class="row">
        <CareActionButton label="记录养护" @press="openPage('record', id)" />
        <CareActionButton label="健康观察" variant="secondary" @press="openPage('observe', id)" />
        <CareActionButton label="新增计划" variant="secondary" @press="openPage('plan', id)" />
      </view>
      <SectionHeader title="养护历史" action-label="查看全部" @action="openPage('history', id)" />
      <CareTimeline :entries="entries.slice(0, 3)" @photo="preview" />
      <SectionHeader title="成长照片" :action-label="plant.archived ? undefined : '添加照片'" @action="openPage('record', id, '&kind=growth')" />
      <CareTimeline :entries="photos" empty-label="还没有成长照片" @photo="preview" />
      <view class="row">
        <CareActionButton :label="plant.archived ? '恢复档案' : '归档植物'" variant="secondary" @press="changeArchive" />
        <CareActionButton label="删除植物" variant="danger" @press="askingDelete = true" />
      </view>
      <ConfirmDialog :open="askingDelete" title="删除这株植物？"
        description="档案将从列表移除，养护计划将清除。已有养护记录仍保留在日历中。"
        confirm-label="确认删除" :loading="diary.saving" danger @cancel="askingDelete = false" @confirm="removePlant" />
    </view>
    </template>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../../stores/diary'
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { timeline } from '../../services/careTimeline'
import { openPage, previewDiaryPhoto } from '../../services/navigation'
import PlantPhoto from '../../components/PlantPhoto.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import CareActionButton from '../../components/CareActionButton.vue'
import CareTimeline from '../../components/CareTimeline.vue'
import EmptyState from '../../components/EmptyState.vue'
import ConfirmDialog from '../../components/ConfirmDialog.vue'
import StatusBadge from '../../components/StatusBadge.vue'
const id = ref('')
const askingDelete = ref(false)
async function changeArchive() {
  if (!plant.value) return
  const restoring = plant.value.archived
  if (await diary.setPlantState(id.value, restoring ? 'restore' : 'archive')) {
    uni.showToast({ title: restoring ? '已恢复档案' : '已归档', icon: 'success' })
  }
}
async function removePlant() {
  if (!await diary.setPlantState(id.value, 'delete')) return
  askingDelete.value = false
  uni.showToast({ title: '已删除档案', icon: 'success' })
  uni.switchTab({ url: '/pages/plants/index' })
}
onLoad(query => { id.value = query?.id || '' })
const plant = computed(() => diary.data.plants.find(item => item.id === id.value && !item.deletedAt))
const plans = computed(() => diary.data.plans.filter(item => item.plantId === id.value))
function taskFor(planId: string) { return diary.openTasks.find(item => item.planId === planId) }
function complete(planId: string) {
  const task = taskFor(planId)
  if (task) openPage('record', id.value, '&task=' + encodeURIComponent(task.id))
}
const entries = computed(() => id.value ? timeline(diary.data, { plantId: id.value }) : [])
const photos = computed(() => entries.value.filter(item => item.eventType === '成长照片'))
const preview = previewDiaryPhoto
const diary = useDiary()
</script>
