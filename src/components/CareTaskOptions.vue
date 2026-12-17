<template>
  <ConfirmDialog :open="!!task && mode === 'skip'" title="跳过本次任务？"
    description="跳过后不会新增养护记录，下次日期从今天按周期计算。"
    confirm-label="确认跳过" :loading="diary.saving" @confirm="skip" @cancel="close" />
  <view v-if="task && mode === 'postpone'" class="panel sheet postpone-panel">
    <text>延期到哪一天？</text>
    <picker class="postpone-picker" mode="date" :start="earliest" :value="earliest" @change="postpone"><view>{{ earliest }} 或更晚</view></picker>
    <CareActionButton label="取消" variant="secondary" @press="close" />
  </view>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { addDays, dayKey } from '../domain/diary'
import { useDiary } from '../stores/diary'
import CareActionButton from './CareActionButton.vue'
import ConfirmDialog from './ConfirmDialog.vue'
const props = defineProps<{ taskId: string }>()
const emit = defineEmits<{ close: [] }>()
const diary = useDiary()
const mode = ref('')
const task = computed(() => diary.openTasks.find(item => item.id === props.taskId))
const earliest = computed(() => addDays(task.value && task.value.dueAt > dayKey() ? task.value.dueAt : dayKey(), 1))
watch(() => props.taskId, () => {
  if (!props.taskId) return
  mode.value = ''
  uni.showActionSheet({
    itemList: ['延期', '跳过'],
    success(result) { mode.value = result.tapIndex === 0 ? 'postpone' : 'skip' },
    fail: close,
  })
})
function close() { emit('close') }
async function skip() {
  if (await diary.changeTask(props.taskId, 'skipped')) close()
}
async function postpone(event: { detail: { value: string } }) {
  if (await diary.changeTask(props.taskId, 'postponed', event.detail.value)) close()
  else uni.showToast({ title: '延期未保存，请重试', icon: 'none' })
}
</script>

<style scoped>
.postpone-panel {
  position: fixed;
  z-index: 99;
  left: 40rpx;
  right: 40rpx;
  bottom: calc(24rpx + env(safe-area-inset-bottom));
  border: 1px solid var(--sprout-border);
  box-shadow: 0 8px 30px rgba(32, 18, 15, .2);
}
.postpone-picker { min-height: 44px; }
</style>
