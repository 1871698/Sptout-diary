<template>
  <view class="sprout-theme today" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <view v-if="diary.initialLoading" class="today-state">
      <EmptyState state="loading" title="正在读取养护数据…" />
    </view>
    <view v-else-if="diary.loadError" class="today-state">
      <EmptyState title="数据读取失败" state="error" action-label="重试" @action="diary.reload" />
    </view>
    <view v-else class="today-page">
      <view class="today-hero">
        <image class="today-hero__image" :src="uiAssets.homeAtmosphere.sunlightMonstera" mode="aspectFill" aria-label="阳光下的龟背竹" />
        <view class="today-hero__shade" aria-hidden="true" />
        <view class="today-hero__content">
          <view class="today-hero__top">
            <view class="today-brand">
              <text class="today-brand__cn">一盆四季</text>
              <text class="today-brand__en">Sprout Diary</text>
            </view>
            <text v-if="diary.mode === 'local'" class="today-hero__tag">本地演示</text>
          </view>
          <view class="today-hero__copy">
            <text class="today-hero__date">{{ dateLabel }}</text>
            <text class="today-hero__greeting">{{ greeting }}，</text>
            <text class="today-hero__title">今天也好好照顾它们</text>
          </view>
        </view>
      </view>

      <view class="today-body">
        <view class="soft-card week-card" :aria-label="'本周养护，已记录 ' + weekRecordCount + ' 天'">
          <view class="card-head">
            <text class="card-title">本周养护</text>
            <text class="card-meta">{{ weekRecordCount }} 天有记录</text>
          </view>
          <view class="week-row">
            <view v-for="day in weekDays" :key="day.day" class="week-day">
              <text class="week-day__label" :class="{ 'week-day__label--today': day.isToday }">{{ day.label }}</text>
              <view class="week-day__dot" :class="{ 'week-day__dot--recorded': day.recorded, 'week-day__dot--today': day.isToday && !day.recorded }">
                <text v-if="day.recorded" class="week-day__check">✓</text>
                <text v-else-if="day.isToday">{{ day.dateNumber }}</text>
              </view>
            </view>
          </view>
        </view>

        <view class="soft-card progress-card">
          <view class="progress-head">
            <view class="progress-copy">
              <text class="card-title">今日进度</text>
              <text class="progress-sub">{{ completed }} 项已完成 · {{ tasks.length }} 项待处理</text>
            </view>
            <text class="progress-value">{{ progress }}%</text>
          </view>
          <view class="progress-track" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100" aria-label="今日养护完成进度">
            <view class="progress-fill" :style="{ width: progress + '%' }" />
          </view>
        </view>

        <view class="section-head">
          <text class="section-title">今日养护</text>
          <text class="section-meta">{{ tasks.length }} 项待办</text>
        </view>

        <view v-if="nextTask" class="next-task" role="button" :aria-label="'记录' + nextTask.plant.name + '的' + taskLabel(nextTask)" @tap="record(nextTask)">
          <view class="next-task__thumb">
            <PlantPhoto v-if="nextTask.plant.coverImage" :src="nextTask.plant.coverImage" :alt="nextTask.plant.name" ratio="square" />
            <view v-else class="next-task__placeholder">
              <image :src="uiAssets.taskCard.photoPlaceholder" mode="aspectFit" aria-hidden="true" />
            </view>
          </view>
          <view class="next-task__copy">
            <text class="next-task__eyebrow">下一项</text>
            <text class="next-task__title">{{ nextTask.plant.name }} · {{ taskLabel(nextTask) }}</text>
            <text class="next-task__meta">{{ taskDueLabel(nextTask) }} · {{ nextTask.reminderTime }}</text>
          </view>
          <view class="next-task__orb" aria-hidden="true"><text>→</text></view>
        </view>
        <view v-else class="soft-card quiet-card">
          <text class="quiet-card__title">今天没有待处理任务</text>
          <text class="quiet-card__copy">看看土壤和叶片，也可以记录一次观察。</text>
        </view>

        <view v-if="restTasks.length" class="soft-card task-list">
          <view class="task-list__head">
            <text class="task-list__label">其余待办</text>
            <text class="task-list__count">{{ restTasks.length }} 项</text>
          </view>
          <view v-for="task in restTasks" :key="task.id" class="task-row">
            <view class="task-row__main" role="button" :aria-label="'记录' + task.plant.name + '的' + taskLabel(task)" @tap="record(task)">
              <view class="task-row__photo">
                <PlantPhoto v-if="task.plant.coverImage" :src="task.plant.coverImage" :alt="task.plant.name" ratio="square" />
                <image v-else class="task-row__placeholder" :src="uiAssets.taskCard.photoPlaceholder" mode="aspectFit" aria-hidden="true" />
              </view>
              <view class="task-row__copy">
                <view class="task-row__title-line">
                  <text class="task-row__name">{{ task.plant.name }}</text>
                  <text class="task-row__state" :class="{ 'task-row__state--late': isOverdue(task) }">{{ taskDueLabel(task) }}</text>
                </view>
                <text class="task-row__meta">{{ taskLabel(task) }} · {{ task.reminderTime }}</text>
              </view>
            </view>
            <button class="task-row__more" aria-label="延期或跳过" @tap="optionsId = task.id">···</button>
          </view>
        </view>

        <view class="section-head">
          <text class="section-title">我的植物</text>
          <view class="section-tools">
            <button class="round-add" aria-label="添加植物" @tap="openPage('plant-form')">＋</button>
            <button class="section-link" @tap="goPlants">全部 ›</button>
          </view>
        </view>

        <view v-if="railPlants.length" class="plant-rail-wrap">
          <scroll-view scroll-x class="plant-rail">
            <view class="plant-rail__inner">
              <view v-for="plant in railPlants" :key="plant.id" class="plant-mini" role="button"
                :aria-label="'查看' + plant.name + '的植物档案'" @tap="openPage('detail', plant.id)">
                <view class="plant-mini__photo">
                  <PlantPhoto v-if="plant.coverImage" :src="plant.coverImage" :alt="plant.name" ratio="square" />
                  <image v-else class="plant-mini__fallback" :src="uiAssets.plantImages.echeveria" mode="aspectFit" aria-hidden="true" />
                </view>
                <view class="plant-mini__info">
                  <text class="plant-mini__name">{{ plant.name }}</text>
                  <text class="plant-mini__status" :class="{ 'plant-mini__status--due': duePlants.has(plant.id) }">{{ duePlants.has(plant.id) ? '待处理' : (nextCareByPlant.get(plant.id) || '未安排养护') }}</text>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>
        <view v-else class="soft-card empty-plants">
          <image class="empty-plants__art" :src="uiAssets.plantImages.echeveria" mode="aspectFit" aria-hidden="true" />
          <view class="empty-plants__copy">
            <text class="empty-plants__title">还没有植物</text>
            <text class="empty-plants__text">添加第一盆植物，开始记录它的四季。</text>
            <button class="soft-link" @tap="openPage('plant-form')">添加第一盆</button>
          </view>
        </view>

        <view v-if="completed" class="section-head">
          <text class="section-title">今日完成</text>
          <text class="section-meta">{{ completed }} 条</text>
        </view>
        <view v-if="completed" class="soft-card completed-card">
          <CareTimeline :entries="entries" @photo="preview" />
        </view>

        <view class="soft-card tip-card">
          <view class="tip-card__icon" aria-hidden="true">
            <image :src="uiAssets.icons.moisture" mode="aspectFit" />
          </view>
          <view class="tip-card__copy">
            <text class="tip-card__title">养护手记</text>
            <text class="tip-card__text">浇水前先摸摸土壤。如果仍然湿润，可以先记录检查结果，等土壤干一些再判断。</text>
          </view>
        </view>
      </view>
    </view>
    <CareTaskOptions :task-id="optionsId" @close="optionsId = ''" />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { useDiary } from '../../stores/diary'
import { uiAssets } from '../../config/uiAssets'
import { addDays, dayKey, type CareTask } from '../../domain/diary'
import { timeline } from '../../services/careTimeline'
import { openPage, previewDiaryPhoto } from '../../services/navigation'
import CareTaskOptions from '../../components/CareTaskOptions.vue'
import PlantPhoto from '../../components/PlantPhoto.vue'
import EmptyState from '../../components/EmptyState.vue'
import CareTimeline from '../../components/CareTimeline.vue'

const diary = useDiary()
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
  }).sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.reminderTime.localeCompare(b.reminderTime)))
const nextTask = computed(() => tasks.value[0])
const restTasks = computed(() => tasks.value.slice(1))
const entries = computed(() => timeline(diary.data, { day: today.value, taskOnly: true }))
const completed = computed(() => entries.value.length)
const progress = computed(() => {
  const total = completed.value + tasks.value.length
  return total ? Math.round(completed.value / total * 100) : 0
})
const optionsId = ref('')
const preview = previewDiaryPhoto

function taskLabel(task: CareTask) {
  return task.customTitle || task.careType
}
function taskDueLabel(task: CareTask) {
  return task.dueAt < today.value ? '已逾期' : '今天'
}
function isOverdue(task: CareTask) {
  return task.dueAt < today.value
}
function record(task: CareTask) {
  openPage('record', task.plantId, '&task=' + encodeURIComponent(task.id))
}
function goPlants() {
  uni.switchTab({ url: '/pages/plants/index' })
}

const weekDayLabels = ['一', '二', '三', '四', '五', '六', '日']
const careRecordDays = computed(() => new Set(
  diary.data.records.filter(record => record.type !== '成长照片').map(record => record.date),
))
const weekDays = computed(() => {
  const current = new Date(today.value + 'T12:00:00')
  const start = addDays(today.value, -((current.getDay() + 6) % 7))
  return weekDayLabels.map((label, index) => {
    const day = addDays(start, index)
    return {
      day,
      label,
      dateNumber: Number(day.slice(-2)),
      isToday: day === today.value,
      recorded: careRecordDays.value.has(day),
    }
  })
})
const weekRecordCount = computed(() => weekDays.value.filter(day => day.recorded).length)

const nextCareByPlant = computed(() => {
  const labels = new Map<string, string>()
  const upcoming = [...diary.openTasks].sort((a, b) => a.dueAt.localeCompare(b.dueAt))
  for (const task of upcoming) {
    if (!labels.has(task.plantId)) {
      labels.set(task.plantId, (task.customTitle || task.careType) + ' · ' + task.dueAt.slice(5).replace('-', '/'))
    }
  }
  return labels
})
const duePlants = computed(() => new Set(tasks.value.map(task => task.plantId)))
const railPlants = computed(() => [...diary.activePlants]
  .sort((a, b) => Number(duePlants.value.has(b.id)) - Number(duePlants.value.has(a.id)))
  .slice(0, 8))
</script>

<style scoped lang="scss">
@use '../../styles/tokens' as t;

.today { padding: 0; }
.today-state { padding: t.$space-5; }
.today-page { display: flex; flex-direction: column; }

.today-hero {
  position: relative;
  height: 600rpx;
  margin: 20rpx 24rpx 0;
  overflow: hidden;
  border-radius: t.$feature-radius;
  background: var(--sprout-primary-deep);
  box-shadow: var(--sprout-float-shadow);
}
.today-hero__image { position: absolute; inset: 0; width: 100%; height: 100%; }
.today-hero__shade { position: absolute; inset: 0; background: var(--sprout-hero-scrim); pointer-events: none; }
.today-hero__content {
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
  padding: 30rpx 30rpx 88rpx;
  color: #fff;
}
.today-hero__top { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.today-brand { display: flex; align-items: baseline; gap: 12rpx; min-width: 0; text-shadow: 0 2rpx 12rpx rgba(44, 20, 16, .4); }
.today-brand__cn { font-size: 20px; font-weight: 800; line-height: 1.2; letter-spacing: .03em; white-space: nowrap; }
.today-brand__en { color: rgba(255, 255, 255, .8); font-size: 10px; line-height: 1.2; letter-spacing: .16em; text-transform: uppercase; white-space: nowrap; }
.today-hero__tag {
  flex: none;
  padding: 6rpx 16rpx;
  border: 1px solid rgba(255, 255, 255, .35);
  border-radius: t.$button-radius;
  background: rgba(255, 255, 255, .18);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.3;
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.today-hero__copy { display: flex; flex-direction: column; gap: 6rpx; text-shadow: 0 4rpx 18rpx rgba(38, 18, 14, .35); }
.today-hero__date { color: rgba(255, 248, 243, .86); font-size: 12px; font-weight: 600; line-height: 1.4; letter-spacing: .03em; }
.today-hero__greeting { color: #fff; font-size: 30px; font-weight: 800; line-height: 1.2; letter-spacing: -.01em; }
.today-hero__title { color: rgba(255, 248, 243, .92); font-size: 21px; font-weight: 600; line-height: 1.35; }

.today-body {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 28rpx;
  margin-top: -56rpx;
  padding: 0 24rpx 48rpx;
  padding-bottom: calc(48rpx + env(safe-area-inset-bottom));
}

.soft-card {
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--sprout-glass-line);
  border-radius: t.$card-radius;
  background: var(--sprout-glass);
  box-shadow: var(--sprout-card-shadow), var(--sprout-highlight);
}

.week-card { padding: 30rpx 28rpx 28rpx; }
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.card-title { color: var(--sprout-text); font-size: 16px; font-weight: 800; line-height: 1.3; }
.card-meta { color: var(--sprout-secondary); font-size: 12px; font-weight: 600; line-height: 1.4; white-space: nowrap; }
.week-row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6rpx; margin-top: 24rpx; }
.week-day { display: flex; flex-direction: column; align-items: center; gap: 10rpx; min-width: 0; }
.week-day__label { color: var(--sprout-secondary); font-size: 12px; font-weight: 600; line-height: 1.3; }
.week-day__label--today { color: var(--sprout-primary); font-weight: 800; }
.week-day__dot {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  background: var(--sprout-surface-soft);
  color: var(--sprout-secondary);
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}
.week-day__dot--recorded { background: var(--sprout-primary); color: var(--sprout-on-primary); box-shadow: 0 8rpx 18rpx -10rpx rgba(120, 50, 42, .6); }
.week-day__dot--today { border: 2rpx solid var(--sprout-primary); background: var(--sprout-primary-soft); color: var(--sprout-primary); font-weight: 800; }
.week-day__check { font-size: 16px; font-weight: 800; line-height: 1; }

.progress-card { display: flex; flex-direction: column; gap: 22rpx; padding: 30rpx 28rpx; }
.progress-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16rpx; }
.progress-copy { display: flex; flex-direction: column; gap: 6rpx; min-width: 0; }
.progress-sub { color: var(--sprout-secondary); font-size: 12px; line-height: 1.4; }
.progress-value { color: var(--sprout-primary); font-size: 30px; font-weight: 800; line-height: 1; letter-spacing: -.03em; white-space: nowrap; }
.progress-track { height: 14rpx; overflow: hidden; border-radius: t.$button-radius; background: var(--sprout-surface-soft); }
.progress-fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, var(--sprout-primary), var(--sprout-primary-deep)); transition: width .4s ease; }

.section-head { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 4rpx 8rpx 0; }
.section-title { color: var(--sprout-text); font-size: 18px; font-weight: 800; line-height: 1.25; letter-spacing: -.01em; }
.section-meta { color: var(--sprout-secondary); font-size: 12px; font-weight: 600; white-space: nowrap; }
.section-tools { display: flex; align-items: center; gap: 8rpx; }
.round-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 88rpx;
  height: 88rpx;
  min-height: 44px;
  margin: 0;
  padding: 0;
  border: 1px solid var(--sprout-border);
  border-radius: 50%;
  background: var(--sprout-surface);
  color: var(--sprout-primary);
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
  box-shadow: var(--sprout-card-shadow);
}
.round-add::after, .section-link::after, .task-row__more::after, .soft-link::after { border: 0; }
.round-add:active, .section-link:active, .task-row__main:active, .plant-mini:active, .next-task:active { opacity: .78; }
.section-link { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; margin: 0; padding: 0 8rpx; background: transparent; color: var(--sprout-primary); font-size: 13px; font-weight: 700; line-height: 1; white-space: nowrap; }

.next-task {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20rpx;
  overflow: hidden;
  padding: 24rpx 26rpx;
  border-radius: t.$card-radius;
  background: linear-gradient(100deg, var(--sprout-primary), var(--sprout-primary-deep));
  color: var(--sprout-on-primary);
  box-shadow: var(--sprout-float-shadow), var(--sprout-highlight);
  transition: opacity t.$motion-press ease, transform t.$motion-press ease;
}
.next-task:active { transform: scale(.985); }
.next-task__thumb {
  box-sizing: border-box;
  flex: 0 0 96rpx;
  width: 96rpx;
  height: 96rpx;
  overflow: hidden;
  border: 2rpx solid rgba(255, 255, 255, .36);
  border-radius: 28rpx;
  background: rgba(255, 255, 255, .22);
}
.next-task__thumb :deep(.photo) { border-radius: 26rpx; }
.next-task__placeholder { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; padding: 22rpx; }
.next-task__placeholder image { width: 100%; height: 100%; }
.next-task__copy { display: flex; flex: 1; flex-direction: column; gap: 4rpx; min-width: 0; }
.next-task__eyebrow { font-size: 12px; font-weight: 600; line-height: 1.3; letter-spacing: .04em; opacity: .78; }
.next-task__title { font-size: 18px; font-weight: 800; line-height: 1.3; overflow-wrap: anywhere; }
.next-task__meta { font-size: 12px; line-height: 1.4; opacity: .84; }
.next-task__orb {
  display: flex;
  flex: 0 0 72rpx;
  align-items: center;
  justify-content: center;
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: var(--sprout-surface);
  color: var(--sprout-primary);
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 8rpx 18rpx -8rpx rgba(80, 25, 20, .45);
}

.quiet-card { display: flex; flex-direction: column; gap: 8rpx; padding: 30rpx 28rpx; }
.quiet-card__title { color: var(--sprout-text); font-size: 15px; font-weight: 700; line-height: 1.4; }
.quiet-card__copy { color: var(--sprout-secondary); font-size: 12px; line-height: 1.6; }

.task-list { padding: 0; }
.task-list__head { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; padding: 22rpx 28rpx 14rpx; }
.task-list__label, .task-list__count { color: var(--sprout-secondary); font-size: 12px; font-weight: 600; line-height: 1.4; }
.task-row { display: flex; align-items: center; padding: 0 4rpx 0 28rpx; border-top: 1px solid var(--sprout-border); }
.task-row__main { display: flex; flex: 1; align-items: center; gap: 18rpx; min-width: 0; padding: 20rpx 0; }
.task-row__photo { flex: 0 0 96rpx; width: 96rpx; height: 96rpx; overflow: hidden; border-radius: 28rpx; background: var(--sprout-surface-soft); }
.task-row__photo :deep(.photo) { border-radius: 26rpx; }
.task-row__placeholder { display: block; width: 100%; height: 100%; padding: 24rpx; box-sizing: border-box; }
.task-row__copy { display: flex; flex: 1; flex-direction: column; gap: 6rpx; min-width: 0; }
.task-row__title-line { display: flex; align-items: center; flex-wrap: wrap; gap: 10rpx; min-width: 0; }
.task-row__name { color: var(--sprout-text); font-size: 15px; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
.task-row__state { color: var(--sprout-primary); font-size: 12px; font-weight: 700; line-height: 1.3; white-space: nowrap; }
.task-row__state--late { color: var(--sprout-warning); }
.task-row__meta { color: var(--sprout-secondary); font-size: 12px; line-height: 1.4; overflow-wrap: anywhere; }
.task-row__more {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 88rpx;
  height: 88rpx;
  margin: 0;
  padding: 0;
  background: transparent;
  color: var(--sprout-secondary);
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
}

.plant-rail-wrap { margin: 0 -24rpx; overflow: hidden; }
.plant-rail { width: 100%; white-space: nowrap; }
.plant-rail__inner { display: inline-flex; gap: 16rpx; padding: 4rpx 24rpx 12rpx; }
.plant-mini {
  box-sizing: border-box;
  flex: 0 0 216rpx;
  width: 216rpx;
  padding: 12rpx;
  border: 1px solid var(--sprout-glass-line);
  border-radius: 40rpx;
  background: var(--sprout-glass);
  box-shadow: var(--sprout-card-shadow), var(--sprout-highlight);
  transition: opacity t.$motion-press ease, transform t.$motion-press ease;
}
.plant-mini:active { transform: scale(.98); }
.plant-mini__photo { width: 192rpx; height: 192rpx; overflow: hidden; border-radius: 30rpx; background: var(--sprout-surface-soft); }
.plant-mini__photo :deep(.photo) { border-radius: 28rpx; }
.plant-mini__fallback { display: block; width: 100%; height: 100%; padding: 24rpx; box-sizing: border-box; }
.plant-mini__info { display: flex; flex-direction: column; gap: 4rpx; min-width: 0; padding: 14rpx 8rpx 6rpx; }
.plant-mini__name { color: var(--sprout-text); font-size: 14px; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
.plant-mini__status { display: block; color: var(--sprout-secondary); font-size: 12px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.plant-mini__status--due { color: var(--sprout-primary); font-weight: 700; }

.empty-plants { display: flex; align-items: center; gap: 20rpx; padding: 26rpx 28rpx; }
.empty-plants__art { flex: 0 0 176rpx; width: 176rpx; height: 176rpx; }
.empty-plants__copy { display: flex; flex-direction: column; align-items: flex-start; gap: 6rpx; min-width: 0; }
.empty-plants__title { color: var(--sprout-text); font-size: 15px; font-weight: 700; line-height: 1.4; }
.empty-plants__text { color: var(--sprout-secondary); font-size: 12px; line-height: 1.6; }
.soft-link { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; margin: 2rpx 0 0; padding: 0; background: transparent; color: var(--sprout-primary); font-size: 13px; font-weight: 700; line-height: 1; }

.completed-card { padding: 24rpx 28rpx; }
.completed-card :deep(.timeline) { gap: 18rpx; }
.completed-card :deep(.timeline__entry) { padding-top: 0; padding-bottom: 18rpx; padding-left: 20rpx; border-left-color: var(--sprout-primary); }
.completed-card :deep(.timeline__entry:last-child) { padding-bottom: 0; }
.completed-card :deep(.timeline__date) { color: var(--sprout-secondary); }

.tip-card { display: flex; align-items: flex-start; gap: 20rpx; padding: 26rpx 28rpx; }
.tip-card__icon { display: flex; flex: 0 0 72rpx; align-items: center; justify-content: center; width: 72rpx; height: 72rpx; border-radius: 50%; background: var(--sprout-butter); }
.tip-card__icon image { width: 36rpx; height: 36rpx; }
.tip-card__copy { display: flex; flex-direction: column; gap: 6rpx; min-width: 0; }
.tip-card__title { color: var(--sprout-text); font-size: 14px; font-weight: 700; line-height: 1.4; }
.tip-card__text { color: var(--sprout-secondary); font-size: 12px; line-height: 1.65; }
</style>
