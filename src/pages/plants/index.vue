<template>
  <view class="sprout-theme sprout-page botanical" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <view class="botanical-heading">
      <text class="botanical-title">MY PLANT</text>
      <text class="muted">我的植物</text>
      <button v-if="!diary.initialLoading && !diary.loadError" class="botanical-add"
        aria-label="添加植物" @tap="openPage('plant-form')">＋</button>
      <image class="botanical-leaves" :src="uiAssets.homeDecoration.silverDollar" mode="aspectFit" aria-hidden="true" />
    </view>
    <view v-if="diary.initialLoading"><EmptyState title="正在读取植物档案…" state="loading" /></view>
    <view v-if="diary.loadError && !diary.initialLoading"><EmptyState title="无法读取植物档案" state="error" action-label="重试" @action="diary.reload" /></view>
    <view v-if="!diary.initialLoading && !diary.loadError" class="sheet">
      <view class="botanical-search">
        <image :src="uiAssets.icons.search" mode="aspectFit" class="botanical-icon" aria-hidden="true" />
        <input v-model="search" placeholder="Search your plants" aria-label="搜索植物名称、学名或分类" confirm-type="search" />
        <button v-if="search" class="botanical-clear" aria-label="清空搜索" @tap="search = ''">清空</button>
      </view>
      <scroll-view scroll-x class="botanical-scroll">
        <view class="botanical-filters">
          <button v-for="option in locations" :key="option" class="botanical-chip" :class="{ 'is-selected': location === option }"
            :aria-pressed="location === option" @tap="location = option">{{ option || '全部' }}</button>
        </view>
      </scroll-view>
      <view v-if="!filtered.length">
        <EmptyState :title="collection.length ? '没有符合条件的植物' : archived ? '还没有归档植物' : '还没有植物'"
          :action-label="collection.length ? '清除筛选' : archived ? undefined : '添加植物'" @action="emptyAction" />
      </view>
      <view v-if="filtered.length" class="collection" :class="{ 'collection--list': compact }">
        <view v-for="plant in filtered" :key="plant.id" class="botanical-card" role="button"
          :aria-label="'查看' + plant.name" @tap="openPage('detail', plant.id)">
          <view class="botanical-media" :class="{ 'botanical-media--empty': !plant.coverImage }">
            <PlantPhoto v-if="plant.coverImage" :src="plant.coverImage" :alt="plant.name" fit="aspectFit" />
            <image v-else :src="uiAssets.icons.leaf" class="botanical-placeholder" mode="aspectFit" aria-hidden="true" />
          </view>
          <view class="botanical-info">
            <text class="botanical-name">{{ plant.name }}</text>
            <view class="botanical-care">
              <image class="botanical-icon" :src="uiAssets.icons.calendar" mode="aspectFit" aria-hidden="true" />
              <view class="botanical-care-copy">
                <text>{{ archived ? '已归档' : care.get(plant.id)?.label || (planStates.get(plant.id) || '未设置计划') }}</text>
                <text v-if="!archived && care.get(plant.id)" class="muted">{{ care.get(plant.id)?.date }} 到期 · {{ care.get(plant.id)?.status }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view class="row botanical-actions">
        <text class="muted">{{ archived ? '已归档' : '在养植物' }} · {{ filtered.length }} 株</text>
        <view class="botanical-controls">
          <CareActionButton :label="archived ? '查看在养' : '查看归档'" variant="secondary" @press="setArchived(!archived)" />
          <CareActionButton :label="compact ? '切换网格' : '切换列表'" variant="secondary" @press="compact = !compact" />
        </view>
      </view>
      <view class="botanical-preview">
        <CareActionButton :label="showPreview ? '收起素材预览' : '查看植物素材预览'" variant="secondary"
          @press="showPreview = !showPreview" />
        <view v-if="showPreview" class="preview-content">
          <text class="muted">本地植物照片 · 素材预览</text>
          <view class="collection">
            <view v-for="photo in previewPhotos" :key="photo.src" class="botanical-card" :class="{ 'botanical-card--cutout': photo.cutout }">
              <view class="botanical-media">
                <image :src="photo.src" :aria-label="photo.name" mode="aspectFit" lazy-load class="preview-photo" />
              </view>
              <view class="botanical-info"><text class="botanical-name">{{ photo.name }}</text></view>
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useDiary } from '../../stores/diary'
import { filterPlants } from '../../domain/plants'
import { dayKey } from '../../domain/diary'
import { openPage } from '../../services/navigation'
import { plantPreviewPhotos, uiAssets } from '../../config/uiAssets'
import PlantPhoto from '../../components/PlantPhoto.vue'
import CareActionButton from '../../components/CareActionButton.vue'
import EmptyState from '../../components/EmptyState.vue'

const diary = useDiary()
const search = ref('')
const location = ref('')
const compact = ref(false)
const showPreview = ref(false)
const previewPhotos = [
  { name: '拟石莲花 · 透明素材', src: uiAssets.plantImages.echeveria, cutout: true },
  { name: '芦荟 · 透明素材', src: uiAssets.plantImages.aloe, cutout: true },
  { name: '长寿花 · 透明素材', src: uiAssets.plantImages.kalanchoe, cutout: true },
  ...plantPreviewPhotos.map(photo => ({ ...photo, cutout: false })),
]
const archived = ref(false)
const today = ref(dayKey())
onShow(() => { today.value = dayKey() })
const collection = computed(() => archived.value ? diary.archivedPlants : diary.activePlants)
const locations = computed(() => ['', ...new Set(collection.value.map(item => item.location).filter(Boolean))])
const filtered = computed(() => filterPlants(collection.value, archived.value, search.value, location.value))
const planStates = computed(() => {
  const states = new Map<string, string>()
  for (const plan of diary.data.plans) {
    if (plan.enabled) states.set(plan.plantId, '暂无待办')
    else if (!states.has(plan.plantId)) states.set(plan.plantId, '计划已暂停')
  }
  return states
})
const care = computed(() => {
  const summaries = new Map<string, { label: string; date: string; status: string }>()
  const ordered = [...diary.openTasks].sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.reminderTime.localeCompare(b.reminderTime))
  for (const task of ordered) {
    if (summaries.has(task.plantId)) continue
    summaries.set(task.plantId, {
      label: task.customTitle || task.careType,
      date: task.dueAt.slice(5).replace('-', '月') + '日',
      status: task.dueAt < today.value ? '已逾期' : task.dueAt === today.value ? '今日待办' : task.status === 'postponed' ? '已延期' : '待开始',
    })
  }
  return summaries
})
function setArchived(value: boolean) {
  archived.value = value
  location.value = ''
}
function emptyAction() {
  if (collection.value.length) {
    search.value = ''
    location.value = ''
  } else if (!archived.value) openPage('plant-form')
}
watch(locations, options => {
  if (!options.includes(location.value)) location.value = ''
})
</script>

<style scoped lang="scss">
@use '../../styles/tokens' as t;
.botanical { @include t.forest-garden; }
.botanical { display: flex; flex-direction: column; gap: 28rpx; min-height: 100vh; padding-bottom: 48rpx; padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); }
.botanical-heading { position: relative; display: flex; flex-direction: column; align-items: center; padding: 16rpx 76rpx; }
.botanical-title { color: var(--sprout-primary); font: 29px/1.25 Georgia, serif; letter-spacing: 2px; }
.botanical-leaves { position: absolute; width: 120rpx; height: 120rpx; left: 0; top: -12rpx; opacity: .28; pointer-events: none; }
.botanical-add {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: t.$touch;
  height: t.$touch;
  margin: 0;
  padding: 0;
  border-radius: 50%;
  background: var(--sprout-primary);
  color: var(--sprout-on-primary);
  font-size: 22px;
  line-height: t.$touch;
}
.botanical-add::after { border: 0; }
.botanical-title, .botanical-heading .muted { position: relative; z-index: 1; }
.botanical-actions { justify-content: space-between; flex-wrap: wrap; }
.botanical-controls { display: flex; flex-wrap: wrap; gap: 16rpx; }
.botanical-scroll { border-radius: 999px; background: var(--sprout-surface); }
.botanical-preview, .preview-content { display: flex; flex-direction: column; gap: 20rpx; }
.preview-photo { display: block; width: 100%; height: 300rpx; }

.botanical-search { display: flex; align-items: center; gap: 12rpx; min-height: 44px; padding: 0 20rpx; border-radius: 999px; background: var(--sprout-surface); }
.botanical-search input { min-width: 0; flex: 1; min-height: 44px; }
.botanical-icon { width: 32rpx; height: 32rpx; flex: none; background: var(--sprout-surface-soft); border-radius: 8rpx; }
.botanical-scroll { width: 100%; white-space: nowrap; }
.botanical-filters { display: inline-flex; align-items: center; gap: 16rpx; }
.botanical-clear, .botanical-chip { min-height: 44px; margin: 0; padding: 0 20rpx; border-radius: 999px; font-size: 14px; color: var(--sprout-text); background: transparent; }
.botanical-clear::after, .botanical-chip::after { border: 0; }
.is-selected { background: var(--cal-track); color: var(--cal-ink); font-weight: 700; }
.collection { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 32rpx 20rpx; align-items: start; padding-top: 24rpx; }
.collection--list { grid-template-columns: minmax(0, 1fr); }
.botanical-card { min-width: 0; display: flex; flex-direction: column; }
.botanical-card:active { opacity: .8; }
.botanical-card:nth-child(even) { margin-top: 18rpx; }
.botanical-media { position: relative; z-index: 1; margin: 0 10rpx; background: var(--sprout-surface-soft); border-radius: 90rpx 24rpx 54rpx 24rpx; overflow: hidden; }
.botanical-card:nth-child(even) .botanical-media { border-radius: 24rpx 60rpx 24rpx 64rpx; }
.botanical-placeholder { display: block; width: 32%; height: 100%; position: absolute; top: 0; left: 34%; }
.botanical-media--empty { aspect-ratio: 1; }
.botanical-info, .botanical-care-copy { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
.botanical-info {
  gap: 8rpx;
  margin-top: -28rpx;
  padding: 42rpx 18rpx 18rpx;
  border-radius: t.$feature-radius;
  background: var(--sprout-surface);
}
.botanical-card--cutout .botanical-media {
  overflow: visible;
  background: transparent;
}
.botanical-card--cutout .preview-photo {
  transform: translateY(-20rpx);
}
.botanical-card--cutout .botanical-info { margin-top: -52rpx; padding-top: 46rpx; }
.botanical-name { font-weight: 700; }
.botanical-care { display: flex; align-items: flex-start; gap: 8rpx; color: var(--sprout-secondary); font-size: 13px; }
.collection--list .botanical-card { display: flex; flex-direction: row; align-items: center; margin-top: 0; background: var(--sprout-surface); border-radius: t.$feature-radius; }
.collection--list .botanical-info { margin: 0; padding: 16rpx; }
.collection--list .botanical-media { width: 160rpx; flex: none; border-radius: 24rpx; }

.botanical-title, .botanical-heading > .muted, .botanical-actions > .muted, .preview-content > .muted {
  color: var(--cal-paper);
  text-shadow: 0 1px 3px var(--cal-ink);
}
.botanical-add { background: var(--cal-paper); color: var(--cal-ink); }
</style>
