<template>
  <view class="sprout-theme sprout-page today" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <view class="garden-intro">
      <text class="garden-brand">芽记</text><text class="garden-brand-en">Sprout Diary</text>
      <text class="garden-date">{{ dateLabel }}</text>
      <text class="garden-title">{{ greeting }}，看看你的植物</text>
      <text v-if="diary.mode === 'local'" class="garden-mode">本地演示模式</text>
      <image class="garden-decoration" :src="uiAssets.homeDecoration.silverDollar" mode="aspectFit" aria-hidden="true" />
    </view>

    <view v-if="diary.initialLoading">
      <EmptyState state="loading" title="正在读取养护数据…" />
    </view>
    <view v-if="diary.loadError && !diary.initialLoading">
      <EmptyState title="数据读取失败" state="error" action-label="重试" @action="diary.reload" />
    </view>
    <view v-if="ready" class="garden-content">
      <view v-if="tasks.length" class="garden-priority">
        <text>{{ tasks.length }} 项养护待处理</text>
        <CareActionButton :label="tasks[0].careType === '土壤检查' ? '记录检查' : '记录养护'" @press="record(tasks[0])" />
      </view>

      <view class="garden-section">
        <SectionHeader title="我的植物" action-label="添加植物" @action="openPage('plant-form')" />
        <view v-if="diary.activePlants.length" class="garden-collection">
          <view class="garden-search">
            <image :src="uiAssets.icons.search" mode="aspectFit" class="garden-search__icon" aria-hidden="true" />
            <input v-model="plantQuery" confirm-type="search" placeholder="搜索我的植物" class="garden-search__input" aria-label="搜索我的植物" />
          </view>
          <view class="garden-filters">
            <view class="garden-filters__row">
              <button v-for="filter in plantFilters" :key="filter.label" class="garden-filter"
                :class="{ 'garden-filter--selected': filter.value === plantLocation }"
                 :aria-pressed="filter.value === plantLocation" @tap="plantLocation = filter.value">{{ filter.label }}</button>
            </view>
          </view>
          <view v-if="previewPlants.length" class="garden-plants">
            <view v-for="plant in previewPlants" :key="plant.id" class="garden-plant" role="button"
              :aria-label="'查看植物档案，' + plant.name" @tap="openPage('detail', plant.id)">
              <view class="garden-plant__image">
                <PlantPhoto v-if="plant.coverImage" :src="plant.coverImage" :alt="plant.name" />
                <image v-else class="garden-plant__art" :src="uiAssets.plantImages.echeveria" mode="aspectFit" aria-hidden="true" />
              </view>
              <view class="garden-plant__body">
                <text class="garden-task__name">{{ plant.name }}</text>
                <text v-if="plant.location" class="garden-task__time">{{ plant.location }}</text>
                <text class="garden-plant__status" :class="{ 'garden-plant__status--due': duePlants.has(plant.id) }">
                  {{ duePlants.has(plant.id) ? '有待处理任务' : (nextCareByPlant.get(plant.id) || '未安排养护') }}
                </text>
              </view>
            </view>
          </view>
          <text v-else class="garden-hint">没有找到符合条件的植物</text>
        </view>
        <view v-else class="garden-empty">
          <view class="garden-empty__scene" aria-hidden="true">
            <view class="garden-empty__halo" />
            <image class="garden-empty__art" :src="uiAssets.plantImages.echeveria" mode="aspectFit" />
            <image class="garden-empty__second" :src="uiAssets.plantImages.aloe" mode="aspectFit" />
          </view>
          <text class="garden-hint">添加第一盆植物，开始记录它的成长。</text>
        </view>
      </view>

      <view class="garden-section">
        <SectionHeader title="今日养护" />
        <view class="garden-summary">
        <view class="garden-summary__counts">
          <view><text class="garden-number">{{ tasks.length }}</text><text>待处理</text></view>
          <view><text class="garden-number">{{ completed }}</text><text>已完成</text></view>
        </view>
        <progress :percent="progress" activeColor="#315C46" backgroundColor="#E5EBE0" stroke-width="4" border-radius="4" />
        </view>
        <EmptyState v-if="!tasks.length" title="今天没有待处理任务" />
        <view v-for="group in groups" :key="group.type" class="task-group">
          <text class="task-group__title">{{ group.type }}</text>
          <view v-for="task in group.items" :key="task.id" class="garden-task">
            <view class="garden-task__main" @tap="record(task)" role="button"
              :aria-label="(task.careType === '土壤检查' ? '记录检查' : '记录养护') + '，' + task.plant.name">
              <view class="garden-task__ring" :class="{ 'garden-task__ring--late': task.dueAt < today }" />
              <view class="garden-task__copy">
                <text class="garden-task__name">{{ task.plant.name }}</text>
                <text v-if="task.customTitle" class="garden-task__name">{{ task.customTitle }}</text>
                <text class="garden-task__time">{{ task.dueAt < today ? '已逾期 · ' : '今天 · ' }}{{ task.reminderTime }}</text>
                <text class="garden-task__link">{{ task.careType === '土壤检查' ? '记录检查' : '记录养护' }}</text>
              </view>
            </view>
            <view v-if="task.plant.coverImage" class="garden-task__photo" @tap="openPage('detail', task.plant.id)">
              <PlantPhoto :src="task.plant.coverImage" :alt="task.plant.name" ratio="thumbnail" />
            </view>
            <image v-else class="garden-task__placeholder" :src="uiAssets.taskCard.photoPlaceholder" mode="aspectFit" aria-hidden="true" />
            <button class="garden-task__more" aria-label="延期或跳过" @tap="optionsId = task.id">···</button>
          </view>
        </view>
        <CareTaskOptions :task-id="optionsId" @close="optionsId = ''" />
      </view>

      <view class="garden-section">
        <SectionHeader title="已完成" />
        <CareTimeline v-if="completed" :entries="entries" @photo="preview" />
        <text v-else class="garden-hint">今天还没有完成任务</text>
      </view>

      <view class="garden-tip">
        <image class="garden-tip__icon" :src="uiAssets.icons.moisture" mode="aspectFit" aria-hidden="true" />
        <view class="garden-tip__body">
          <text class="garden-tip__title">养护小贴士</text>
          <text class="garden-hint">浇水前先摸摸土壤。如果仍然湿润，可以先记录检查结果，等土壤干一些再判断。</text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../../stores/diary'
import { uiAssets } from '../../config/uiAssets'
import { computed, ref } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import CareTaskOptions from '../../components/CareTaskOptions.vue'
import { dayKey, type CareTask } from '../../domain/diary'
import { timeline } from '../../services/careTimeline'
import { openPage, previewDiaryPhoto } from '../../services/navigation'
import PlantPhoto from '../../components/PlantPhoto.vue'
import SectionHeader from '../../components/SectionHeader.vue'
import EmptyState from '../../components/EmptyState.vue'
import CareTimeline from '../../components/CareTimeline.vue'
import CareActionButton from '../../components/CareActionButton.vue'
import { filterPlants } from '../../domain/plants'
const today = ref(dayKey())
const hour = ref(new Date().getHours())
const greeting = computed(() => hour.value < 11 ? '早上好' : hour.value < 18 ? '下午好' : '晚上好')
const dateLabel = computed(() => {
  const [, month, date] = today.value.split('-')
  const weekday = ['日', '一', '二', '三', '四', '五', '六'][new Date(today.value + 'T12:00:00').getDay()]
  return Number(month) + ' 月 ' + Number(date) + ' 日 · 星期' + weekday
})
let clock: ReturnType<typeof setInterval> | undefined
function stopClock() {
  if (clock !== undefined) clearInterval(clock)
  clock = undefined
}
onShow(() => {
  stopClock()
  updateClock()
  clock = setInterval(updateClock, 1000)
})
function updateClock() {
  const now = new Date()
  today.value = dayKey(now)
  hour.value = now.getHours()
}
onHide(stopClock)
onUnload(stopClock)
const tasks = computed(() => diary.openTasks
  .filter(plan => plan.dueAt <= today.value)
  .flatMap(plan => {
    const plant = diary.activePlants.find(item => item.id === plan.plantId)
    return plant ? [{ ...plan, plant }] : []
  }).sort((a, b) => a.dueAt.localeCompare(b.dueAt)))
const groups = computed(() => {
  const grouped = new Map<CareTask['careType'], typeof tasks.value>()
  for (const task of tasks.value) {
    const items = grouped.get(task.careType)
    if (items) items.push(task)
    else grouped.set(task.careType, [task])
  }
  return [...grouped].map(([type, items]) => ({ type, items }))
})
const entries = computed(() => timeline(diary.data, { day: today.value, taskOnly: true }))
const completed = computed(() => entries.value.length)
const progress = computed(() => {
  const total = completed.value + tasks.value.length
  return total ? Math.round(completed.value / total * 100) : 0
})
const preview = previewDiaryPhoto
function record(task: CareTask) {
  openPage('record', task.plantId, '&task=' + encodeURIComponent(task.id))
}
const optionsId = ref('')
const diary = useDiary()
const ready = computed(() => !diary.initialLoading && !diary.loadError)
const plantQuery = ref('')
const plantLocation = ref('')
const plantFilters = computed(() => [
  { label: '全部', value: '' },
  ...[...new Set(diary.activePlants.map(plant => plant.location).filter(Boolean))]
    .map(location => ({ label: location, value: location })),
])
const previewPlants = computed(() => {
  const location = plantFilters.value.some(filter => filter.value === plantLocation.value) ? plantLocation.value : ''
  return filterPlants(diary.activePlants, false, plantQuery.value, location).slice(0, 4)
})
const nextCareByPlant = computed(() => {
  const labels = new Map<string, string>()
  const upcoming = [...diary.openTasks].sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  for (const task of upcoming) {
    if (!labels.has(task.plantId)) {
      labels.set(task.plantId, (task.customTitle || task.careType) + ' · ' + task.dueAt.slice(5))
    }
  }
  return labels
})
const duePlants = computed(() => new Set(tasks.value.map(task => task.plantId)))
</script>

<style scoped lang="scss">
@use '../../styles/tokens' as t;
.today { @include t.forest-garden; }
.today { display: flex; flex-direction: column; gap: 32rpx; padding-bottom: 48rpx; }
.garden-content { display: flex; flex-direction: column; gap: 32rpx; }
.garden-intro { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 8rpx; padding: 12rpx 100rpx 0 0; }
.garden-date { font-size: 14px; color: var(--sprout-secondary); }
.garden-title { font-size: 25px; line-height: 1.24; font-weight: 700; color: var(--sprout-primary); }
.garden-mode { padding: 3rpx 12rpx; border-radius: 999rpx; font-size: 12px; color: var(--sprout-secondary); background: var(--sprout-surface-soft); }
.garden-summary { padding: 22rpx 28rpx; border: 1px solid var(--sprout-border); border-radius: t.$card-radius; background: var(--sprout-surface); }
.garden-summary__counts { display: flex; gap: 52rpx; margin-bottom: 12rpx; font-size: 14px; }
.garden-number { color: var(--sprout-primary); font-size: 25px; font-weight: 700; margin-right: 12rpx; }
.garden-section, .task-group { display: flex; flex-direction: column; gap: 16rpx; }
.task-group__title, .garden-hint { color: var(--sprout-secondary); font-size: 14px; }
.task-group__title { font-weight: 600; }
.garden-task { display: flex; align-items: center; gap: 12rpx; padding: 12rpx 8rpx 12rpx 18rpx; border: 1px solid var(--sprout-border); border-radius: t.$card-radius; background: var(--sprout-surface); box-shadow: var(--sprout-card-shadow); }
.garden-task__main { display: flex; align-items: center; flex: 1; min-width: 0; min-height: 44px; gap: 14rpx; }
.garden-task__ring { flex: none; width: 25rpx; height: 25rpx; border: 2rpx solid var(--sprout-primary); border-radius: 50%; }
.garden-task__ring--late { border-color: var(--sprout-error); }
.garden-task__copy { min-width: 0; display: flex; flex-direction: column; }
.garden-task__name { font-size: 15px; font-weight: 700; overflow-wrap: anywhere; }
.garden-task__time, .garden-task__link { color: var(--sprout-secondary); font-size: 13px; }
.garden-task__link { align-self: flex-start; margin-top: 6rpx; padding: 4rpx 14rpx; color: var(--sprout-on-primary); background: var(--sprout-primary); border-radius: 999rpx; font-weight: 600; }
.garden-task__main:active { opacity: .78; }
.garden-task__photo { flex: none; }
.garden-task__more { flex: none; margin: 0; padding: 0; width: 44px; height: 44px; line-height: 44px; background: transparent; color: var(--sprout-primary); font-weight: 700; }
.garden-task__more::after { border: 0; }
.garden-plants { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx; }
.garden-decoration { pointer-events: none; position: absolute; width: 116rpx; height: 116rpx; right: 0; top: 0; opacity: .7; }
.garden-tip { display: flex; align-items: flex-start; gap: 18rpx; padding: 24rpx; border-radius: t.$card-radius; background: var(--sprout-surface-soft); }
.garden-tip__body { min-width: 0; display: flex; flex-direction: column; gap: 8rpx; }
.garden-tip__icon { flex: none; width: 40rpx; height: 40rpx; padding: 8rpx; border-radius: 50%; background: var(--sprout-surface); }
.garden-tip__title { color: var(--sprout-primary); font-weight: 700; }
.garden-task__placeholder { flex: none; width: 38rpx; height: 38rpx; padding: 12rpx; border-radius: 50%; background: var(--sprout-surface-soft); }
.garden-empty { display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 24rpx; border-radius: 32rpx; background: var(--sprout-surface); text-align: center; }
.garden-empty__scene { position: relative; width: 256rpx; height: 164rpx; }
.garden-empty__halo {
  position: absolute; left: 30rpx; right: 30rpx; bottom: 14rpx; height: 104rpx;
  border-radius: 50%; background: var(--sprout-surface-soft);
}
.garden-empty__art { position: absolute; top: 0; left: 46rpx; width: 164rpx; height: 164rpx; }

.garden-intro { align-items: center; padding: 18rpx 64rpx 0; text-align: center; }
.garden-brand { font-size: 31px; font-family: "Songti SC", SimSun, serif; font-weight: 600; letter-spacing: 8rpx; color: var(--sprout-primary); }
.garden-brand-en { color: var(--sprout-secondary); font-family: Georgia, serif; font-size: 14px; letter-spacing: 1px; }
.garden-title { font-size: 18px; }
.garden-decoration { width: 158rpx; height: 158rpx; right: -16rpx; top: -10rpx; opacity: .5; }
.garden-priority { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12rpx; padding: 16rpx 24rpx; border-radius: t.$card-radius; color: var(--sprout-primary); background: var(--sprout-surface); }
.garden-collection { display: flex; flex-direction: column; gap: 20rpx; }
.garden-search { display: flex; align-items: center; gap: 14rpx; min-height: 44px; padding: 0 20rpx; border-radius: 24rpx; background: var(--sprout-surface); }
.garden-search__icon { width: 32rpx; height: 32rpx; flex: none; }
.garden-search__input { flex: 1; min-width: 0; font-size: 15px; }
.garden-filters { width: 100%; }
.garden-filters__row { display: flex; flex-wrap: wrap; gap: 16rpx; }
.garden-filter { min-height: 44px; margin: 0; padding: 0 24rpx; border-radius: 999px; background: var(--sprout-surface); color: var(--sprout-secondary); font-size: 14px; }
.garden-filter::after { border: 0; }
.garden-filter--selected { background: var(--sprout-primary); color: var(--sprout-on-primary); }
.garden-plant { min-width: 0; position: relative; padding-top: 154rpx; }
.garden-plant__image { position: absolute; z-index: 1; top: 0; left: 50%; width: 196rpx; max-width: 85%; transform: translateX(-50%); }
.garden-plant__art { width: 100%; height: 196rpx; }
.garden-plant__body { min-height: 100rpx; display: flex; flex-direction: column; gap: 4rpx; padding: 52rpx 20rpx 24rpx; background: var(--sprout-surface); border-radius: t.$feature-radius; box-shadow: var(--sprout-card-shadow); }
.garden-plant:active { opacity: .8; }
.garden-plant__status { overflow-wrap: anywhere; color: var(--sprout-secondary); font-size: 13px; }
.garden-plant__status--due { color: var(--sprout-warning); }
.garden-empty { padding: 26rpx 20rpx; }
.garden-empty__scene { width: 365rpx; max-width: 100%; height: 215rpx; }
.garden-empty__halo { left: 16rpx; right: 16rpx; bottom: 18rpx; height: 132rpx; }
.garden-empty__art { left: 20rpx; top: 38rpx; width: 192rpx; height: 176rpx; z-index: 1; }
.garden-empty__second { position: absolute; right: 22rpx; top: 0; width: 186rpx; height: 190rpx; }

.garden-intro .garden-brand, .garden-intro .garden-brand-en, .garden-intro .garden-date,
.garden-intro .garden-title, .task-group__title, .garden-section > .garden-hint,
.garden-collection > .garden-hint, .garden-section :deep(.section__title) {
  color: var(--cal-paper);
  text-shadow: 0 1px 3px var(--cal-ink);
}
.garden-search { border-radius: 999px; }
.garden-filter { color: var(--cal-paper); border: 1px solid var(--cal-track); background: transparent; }
.garden-filter--selected { color: var(--cal-ink); background: var(--cal-paper); }
</style>
