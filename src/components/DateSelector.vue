<template>
  <view class="dates">
    <view class="dates__header">
      <CareActionButton label="上一周" variant="secondary" :disabled="disabled" @press="$emit('previous')" />
      <text class="dates__title">{{ title }}</text>
      <CareActionButton label="下一周" variant="secondary" :disabled="disabled" @press="$emit('next')" />
    </view>
    <view class="dates__row">
      <button v-for="date in dates" :key="date.id" class="dates__day"
        :class="{ 'dates__day--selected': date.id === modelValue }"
        :disabled="disabled" :aria-label="describe(date)" @tap="$emit('update:modelValue', date.id)">
        <text>{{ date.weekday }}</text>
        <text class="dates__number">{{ date.day }}</text>
        <view class="dates__marks">
          <view v-if="date.pending" class="dates__dot" />
          <view v-if="date.recorded" class="dates__dot dates__dot--solid" />
        </view>
      </button>
    </view>
    <view class="dates__legend">
      <text>○ 待处理</text>
      <text>● 已记录</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import CareActionButton from './CareActionButton.vue'

interface DateOption {
  id: string
  weekday: string
  day: number
  pending?: boolean
  recorded?: boolean
}
const props = defineProps<{ title: string; dates: DateOption[]; modelValue: string; disabled?: boolean }>()
defineEmits<{ 'update:modelValue': [id: string]; previous: []; next: [] }>()

function describe(date: DateOption) {
  return [
    date.id,
    date.weekday,
    date.id === props.modelValue ? '已选中' : '',
    date.pending ? '有待处理任务' : '',
    date.recorded ? '有养护记录' : '',
  ].filter(Boolean).join('，')
}
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.dates { display: flex; flex-direction: column; gap: t.$space-3; }
.dates__header { display: flex; justify-content: space-between; flex-wrap: wrap; align-items: center; gap: t.$space-1; }
.dates__title { font-weight: 700; }
.dates__row { display: flex; overflow-x: auto; }
.dates__day { flex: 1 0 44px; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: t.$touch; padding: t.$space-2 0; margin: 0; border-radius: t.$button-radius; font-size: 14px; line-height: 1.4; background: var(--sprout-surface); color: var(--sprout-text); }
.dates__day::after { border: 0; }
.dates__day[disabled] { color: var(--sprout-disabled); background: var(--sprout-disabled-bg); }
.dates__day--selected { color: var(--sprout-on-primary); background: var(--sprout-primary); }
.dates__number { font-size: 16px; font-weight: 700; }
.dates__marks, .dates__legend { display: flex; align-items: center; gap: t.$space-1; }
.dates__marks { min-height: 10px; }
.dates__dot { width: 5px; height: 5px; border: 1px solid currentColor; border-radius: 50%; }
.dates__dot--solid { background: currentColor; }
.dates__legend { gap: t.$space-3; color: var(--sprout-secondary); font-size: 13px; }
</style>
