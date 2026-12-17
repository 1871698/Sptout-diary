<template>
  <view class="sprout-theme calendar-page" :class="{ 'sprout-theme--dark': diary.data.dark }" :style="{ paddingTop: top + 'px' }">
    <view class="calendar-title">日历</view>
    <view class="view-tabs">
      <button class="pill" :class="{ active: weekly }" :aria-pressed="weekly" @tap="weekly = true">周视图</button>
      <button class="pill" :class="{ active: !weekly }" :aria-pressed="!weekly" @tap="weekly = false">月视图</button>
    </view>

    <view class="frame">
      <view class="frame-heading">
        <text>{{ year }}年{{ month + 1 }}月</text>
        <button class="icon-button" aria-label="上一段日期" @tap="move(-1)">‹</button>
        <button class="icon-button" aria-label="下一段日期" @tap="move(1)">›</button>
        <button class="icon-button end" aria-label="回到今天" @tap="goToday">
          <image class="line-icon" :src="uiAssets.icons.calendar" mode="aspectFit" />
        </button>
      </view>
      <view class="date-board" :class="{ 'week-board': weekly }">
        <text v-for="(label, index) in weekdays" :key="index" class="weekday">{{ weekly ? label : '周' + label }}</text>
        <button v-for="day in visibleDays" :key="day" class="date-cell"
          :class="{ selected: day === selected, adjacent: day.slice(0, 7) !== selected.slice(0, 7), today: day === today }"
          :aria-label="day + dateMarks(day)" :aria-pressed="day === selected" @tap="selected = day">
          <view class="date-track">
            <view class="date-dot" :class="{ planned: taskDays.has(day), recorded: recordDays.has(day) }" />
            <text class="date-number">{{ dayNumber(day) }}</text>
          </view>
        </button>
      </view>
    </view>

    <view class="frame task-frame">
      <view class="frame-heading">
        <text>{{ weekly ? '本周任务' : '本月任务' }}</text>
        <button class="icon-button end" aria-label="新增养护" @tap="addCare">＋</button>
      </view>
      <view v-if="diary.initialLoading" class="message">正在读取养护数据…</view>
      <view v-else-if="diary.loadError" class="message">
        <text>无法读取养护数据</text>
        <button class="pill" @tap="diary.reload">重试</button>
      </view>
      <view v-else-if="!summaries.length" class="message">这段日期没有养护任务或记录</view>
      <button v-for="item in summaries" :key="item.day" class="summary" @tap="openDay(item.day)">
        <view class="summary-copy">
          <text class="summary-number">{{ dayNumber(item.day) }}</text>
          <text>{{ dateCaption(item.day) }}</text>
        </view>
        <view class="photo-stack">
          <view v-for="(plant, index) in item.plants.slice(0, 4)" :key="plant.id" class="stack-photo"
            :style="{ left: index * 17 + '%' }">
            <PlantPhoto v-if="plant.coverImage" :src="plant.coverImage" :alt="plant.name" ratio="thumbnail" />
            <image v-else class="placeholder" :src="uiAssets.icons.leaf" mode="aspectFit" />
          </view>
          <view v-if="item.plants.length" class="photo-count">
            <text v-if="item.plants.length > 4">+{{ item.plants.length - 4 }}</text>
            <text v-else>{{ item.plants.length }}</text>
            <text class="plant-caption">株植物</text>
          </view>
        </view>
      </button>
    </view>

    <view v-if="!diary.initialLoading && !diary.loadError" id="calendar-day" class="day-panel">
      <SectionHeader :title="selected" />
      <text class="detail-label">计划任务</text>
      <EmptyState v-if="!tasks.length && !skipped.length" title="这天没有计划任务" />
      <CareTaskCard v-for="task in tasks" :key="task.id" :plant-name="task.plant.name" :photo="task.plant.coverImage"
        :task-name="task.customTitle || task.careType"
        :due-label="taskStatus(task) + ' · 计划 ' + task.reminderTime"
        :action-label="task.careType === '土壤检查' ? '记录检查' : '记录养护'"
        @record="openPage('record', task.plantId, '&task=' + encodeURIComponent(task.id))"
        @more="optionsId = task.id" />
      <text v-for="task in skipped" :key="task.id" class="skipped">{{ plantById.get(task.plantId)?.name || '植物' }} · {{ task.customTitle || task.careType }} · 已跳过</text>
      <text class="detail-label">实际记录</text>
      <picker :range="timelineFilters" :value="timelineFilters.indexOf(filter)" @change="filter = timelineFilters[Number($event.detail.value)]">
        <view class="record-filter">{{ filter }} ▾</view>
      </picker>
      <CareTimeline :entries="entries" empty-label="这天没有符合条件的记录" @photo="previewDiaryPhoto" />
    </view>
    <CareTaskOptions :task-id="optionsId" @close="optionsId = ''" />

  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useDiary } from '../../stores/diary'
import { monthView, timeline, timelineFilters, type TimelineFilter } from '../../services/careTimeline'
import { taskDisplayStatus } from '../../services/careTasks'
import { addDays, dayKey, type CareTask, type Plant } from '../../domain/diary'
import { openPage, previewDiaryPhoto } from '../../services/navigation'
import { uiAssets } from '../../config/uiAssets'
import CareTaskOptions from '../../components/CareTaskOptions.vue'
import CareTaskCard from '../../components/CareTaskCard.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import EmptyState from '../../components/EmptyState.vue'
import CareTimeline from '../../components/CareTimeline.vue'
import PlantPhoto from '../../components/PlantPhoto.vue'

const diary = useDiary()
const today = ref(dayKey())
const selected = ref(today.value)
const weekly = ref(false)
const top = ref(32)
const optionsId = ref('')
const filter = ref<TimelineFilter>('全部记录')
const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const parse = (day: string) => new Date(day + 'T12:00:00')
const year = computed(() => parse(selected.value).getFullYear())
const month = computed(() => parse(selected.value).getMonth())
const grid = computed(() => monthView(year.value, month.value))
const weekStart = computed(() => addDays(selected.value, -(parse(selected.value).getDay() + 6) % 7))
const weekDays = computed(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart.value, index)))
const visibleDays = computed(() => weekly.value ? weekDays.value : Array.from({ length: 42 }, (_, index) => addDays(grid.value.firstDay, index - grid.value.offset)))
const plantById = computed(() => new Map(diary.data.plants.map(plant => [plant.id, plant])))
const skippedTasks = computed(() => diary.data.tasks.filter(task => task.status === 'skipped'))
const taskDays = computed(() => new Set([...diary.openTasks, ...skippedTasks.value].map(task => task.dueAt)))
const recordDays = computed(() => new Set(diary.data.records.map(record => record.date)))
const tasks = computed(() => diary.openTasks.filter(task => task.dueAt === selected.value).flatMap(task => {
  const plant = plantById.value.get(task.plantId)
  return plant ? [{ ...task, plant }] : []
}))
const skipped = computed(() => skippedTasks.value.filter(task => task.dueAt === selected.value))
const entries = computed(() => timeline(diary.data, { day: selected.value, filter: filter.value }))
const summaries = computed(() => {
  const range = new Set(weekly.value ? weekDays.value : grid.value.days)
  const byDay = new Map<string, Map<string, Plant>>()
  function include(day: string, plantId: string) {
    if (!range.has(day)) return
    const plants = byDay.get(day) ?? new Map<string, Plant>()
    byDay.set(day, plants)
    const plant = plantById.value.get(plantId)
    if (plant) plants.set(plantId, plant)
  }
  for (const task of [...diary.openTasks, ...skippedTasks.value]) include(task.dueAt, task.plantId)
  for (const record of diary.data.records) include(record.date, record.plantId)
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, plants]) => ({ day, plants: [...plants.values()] }))
})

onShow(() => {
  today.value = dayKey()
  // #ifdef MP-WEIXIN
  top.value = uni.getMenuButtonBoundingClientRect().bottom + 10
  // #endif
})

function goToday() {
  today.value = dayKey()
  selected.value = today.value
}
function move(delta: number) {
  selected.value = weekly.value ? addDays(selected.value, delta * 7) : monthView(year.value, month.value, delta).firstDay
}
function dayNumber(day: string) {
  return Number(day.slice(-2))
}
function dateCaption(day: string) {
  const date = parse(day)
  return (date.getMonth() + 1) + '月 · 周' + weekdays[(date.getDay() + 6) % 7]
}
function dateMarks(day: string) {
  return (day === today.value ? '，今天' : '') + (taskDays.value.has(day) ? '，有计划任务' : '') + (recordDays.value.has(day) ? '，有养护记录' : '')
}
function taskStatus(task: CareTask) {
  if (taskDisplayStatus(task, today.value) === 'overdue') return '已逾期'
  return task.status === 'postponed' ? '已延期' : '待处理'
}
async function openDay(day: string) {
  selected.value = day
  await nextTick()
  uni.pageScrollTo({ selector: '#calendar-day', duration: 180 })
}
function addCare() {
  if (diary.initialLoading || diary.loadError) return
  const plants = diary.activePlants
  if (!plants.length) {
    uni.showToast({ title: '请先添加植物', icon: 'none' })
    return
  }
  uni.showActionSheet({
    itemList: ['建立养护计划', '记录养护'],
    success: ({ tapIndex }) => {
      const page = tapIndex === 0 ? 'plan' : 'record'
      if (plants.length === 1) {
        openPage(page, plants[0].id)
        return
      }
      // 微信操作菜单最多显示六项，按页保留完整植物列表。
      choosePlant(page, plants, 0)
    },
  })
}
function choosePlant(page: string, plants: Plant[], offset: number) {
  const items = plants.slice(offset, offset + 5)
  const more = offset + items.length < plants.length
  uni.showActionSheet({
    itemList: [...items.map(plant => plant.name), ...(more ? ['更多植物'] : [])],
    success: ({ tapIndex }) => {
      if (more && tapIndex === items.length) choosePlant(page, plants, offset + items.length)
      else if (items[tapIndex]) openPage(page, items[tapIndex].id)
    },
  })
}
</script>

<style scoped lang="scss">
@use "../../styles/tokens" as t;

.calendar-page {
  @include t.season-palette;
  min-height: 100vh;
  box-sizing: border-box;
  padding: 0 32rpx 32rpx;
  color: var(--cal-paper);
  background: var(--season-background);
  background-attachment: fixed;
}
.calendar-title { text-align: center; font-size: 56rpx; font-weight: 750; line-height: 1.2; margin-bottom: 48rpx; }
.view-tabs { display: flex; gap: 14rpx; margin-bottom: 29rpx; }
.pill, .icon-button, .date-cell, .summary { padding: 0; margin: 0; color: inherit; background: transparent; line-height: 1; }
.pill::after, .icon-button::after, .date-cell::after, .summary::after { border: 0; }
.pill { display: flex; align-items: center; justify-content: center; min-height: 80rpx; padding: 0 30rpx; border: 1px solid rgba(255, 247, 241, .32); border-radius: 999px; font-size: 28rpx; }
.pill.active { color: var(--cal-ink); background: var(--cal-paper); }
.frame { border: 1px solid rgba(255, 247, 241, .28); border-radius: 62rpx; padding: 0 14rpx 14rpx; margin-bottom: 29rpx; }
.frame-heading { min-height: 151rpx; display: flex; align-items: center; padding: 0 28rpx; font-size: 42rpx; font-weight: 700; }
.icon-button { width: 48rpx; min-height: 80rpx; font-size: 47rpx; display: flex; justify-content: center; align-items: center; }
.icon-button.end { margin-left: auto; width: 76rpx; }
.line-icon { width: 38rpx; height: 38rpx; filter: brightness(0) invert(1); }
.date-board { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-radius: 50rpx; background: var(--cal-paper); color: var(--cal-ink); padding: 36rpx 12rpx 20rpx; text-align: center; }
.weekday { font-size: 27rpx; line-height: 35rpx; font-weight: 700; margin-bottom: 8rpx; }
.date-cell { width: 100%; min-width: 0; height: 72rpx; display: flex; align-items: center; justify-content: center; font-size: 28rpx; font-weight: 650; }
.date-track { display: flex; position: relative; flex-direction: column; align-items: center; justify-content: center; }
.date-number { width: 65rpx; height: 65rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
.today .date-number { border: 1px solid var(--cal-ink); }
.adjacent { color: #a88d84; }
.selected .date-number { color: var(--cal-paper); background: var(--cal-ink); }
.date-dot { position: absolute; bottom: 0; width: 8rpx; height: 8rpx; border-radius: 50%; }
.date-dot.planned { background: var(--sprout-success); }
.date-dot.recorded { background: var(--sprout-primary); }
.date-dot.planned.recorded { width: 15rpx; background: linear-gradient(90deg, var(--sprout-success) 50%, var(--sprout-primary) 50%); }
.week-board { padding-bottom: 29rpx; }
.week-board .date-cell { height: 153rpx; }
.week-board .date-track { background: var(--cal-track); width: 75rpx; height: 153rpx; border-radius: 999px; justify-content: flex-end; padding-bottom: 12rpx; box-sizing: border-box; }
.week-board .date-number { background: var(--cal-paper); width: 57rpx; height: 57rpx; }
.week-board .selected .date-number { background: var(--cal-ink); }
.week-board .date-dot { top: 18rpx; bottom: auto; width: 14rpx; height: 14rpx; }
.week-board .date-dot:not(.planned):not(.recorded) { background: var(--cal-paper); }
.task-frame .frame-heading { font-size: 35rpx; }
.message { color: var(--cal-paper); background: var(--cal-ink); border-radius: 48rpx; padding: 28rpx; font-size: 31rpx; }
.message .pill { margin-top: 18rpx; }
.summary { width: 100%; display: flex; text-align: left; height: 188rpx; margin-bottom: 16rpx; border-radius: 47rpx; overflow: hidden; background: var(--cal-ink); }
.summary:last-child { margin-bottom: 0; }
.summary-copy { box-sizing: border-box; width: 40%; padding: 20rpx 10rpx 18rpx 34rpx; display: flex; flex-direction: column; gap: 14rpx; font-size: 25rpx; line-height: 1.1; }
.summary-number { font-size: 94rpx; font-weight: 700; }
.photo-stack { flex: 1; position: relative; overflow: hidden; border-radius: 47rpx; }
.stack-photo { position: absolute; inset: 0 0 0 auto; background: var(--sprout-surface-soft); overflow: hidden; border-radius: 47rpx; }
.stack-photo :deep(.photo--thumbnail) { width: 100%; height: 100%; }
.placeholder { display: block; width: 48rpx; height: 48rpx; margin: 70rpx auto; }
.photo-count { position: absolute; inset: 0 0 0 62%; display: flex; flex-direction: column; justify-content: center; align-items: center; background: rgba(58, 25, 21, .68); border-radius: 44rpx; color: #fff; font-size: 48rpx; font-weight: 700; }
.plant-caption { font-size: 25rpx; margin-top: 6rpx; }
.day-panel { background: var(--sprout-bg); color: var(--sprout-text); padding: 25rpx; border-radius: 48rpx; display: flex; flex-direction: column; gap: 20rpx; }
.detail-label { font-weight: 700; }
.record-filter, .skipped { display: block; border-radius: 24rpx; padding: 16rpx; background: var(--sprout-surface-soft); }
</style>
