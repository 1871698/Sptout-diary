<template>
  <view class="sprout-theme plants" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <view v-if="diary.initialLoading" class="plants-state">
      <EmptyState title="正在读取植物档案…" state="loading" />
    </view>
    <view v-else-if="diary.loadError" class="plants-state">
      <EmptyState title="无法读取植物档案" state="error" action-label="重试" @action="diary.reload" />
    </view>
    <view v-else class="plants-content">
      <view class="plants-top">
        <view class="plants-heading">
          <view class="plants-heading__copy">
            <text class="plants-title">我的植物</text>
            <text class="plants-subtitle">{{ archived ? '已归档 ' + archivedCount + ' 株 · 在养 ' + activeCount + ' 株' : '在养 ' + activeCount + ' 株 · 归档 ' + archivedCount + ' 株' }}</text>
          </view>
          <button class="mode-pill" :aria-label="archived ? '返回在养植物' : '查看已归档植物'" @tap="setArchived(!archived)">
            {{ archived ? '返回在养' : '归档' }}
          </button>
        </view>

        <view class="soft-card summary-card">
          <view class="summary-copy">
            <text class="summary-label">{{ archived ? '已归档' : '已收录' }}</text>
            <view class="summary-count">
              <text class="summary-number">{{ collection.length }}</text>
              <text class="summary-unit">株</text>
            </view>
            <text class="summary-sub">{{ summarySub }}</text>
            <button v-if="!archived" class="summary-cta" @tap="openPage('plant-form')">＋ 添加植物</button>
          </view>
          <view class="summary-photo">
            <PlantPhoto v-if="summaryPhoto" :src="summaryPhoto" alt="植物照片" ratio="square" />
            <image v-else class="summary-photo__fallback" :src="uiAssets.icons.leaf" mode="aspectFit" aria-hidden="true" />
          </view>
        </view>
      </view>

      <view class="plants-body">
        <view class="plants-search">
          <image class="search-icon" :src="uiAssets.icons.search" mode="aspectFit" aria-hidden="true" />
          <input v-model="search" placeholder="搜索植物名称、学名或分类" aria-label="搜索植物" confirm-type="search" />
          <button v-if="search" class="search-clear" aria-label="清空搜索" @tap="search = ''">清空</button>
        </view>

        <scroll-view scroll-x class="locations-scroll">
          <view class="locations">
            <button v-for="option in locations" :key="option" class="location-chip" :class="{ 'location-chip--selected': location === option }"
              :aria-pressed="location === option" @tap="location = option">{{ option || '全部' }}</button>
          </view>
        </scroll-view>

        <view class="collection-bar">
          <text class="collection-count">{{ archived ? '已归档' : '在养' }} · {{ filtered.length }} 株</text>
          <button class="view-toggle" @tap="compact = !compact">{{ compact ? '切换网格' : '切换列表' }}</button>
        </view>

        <EmptyState v-if="!filtered.length" :title="collection.length ? '没有符合条件的植物' : archived ? '还没有归档植物' : '还没有植物'"
          :action-label="collection.length ? '清除筛选' : archived ? undefined : '添加植物'" @action="emptyAction" />

        <view v-if="filtered.length" class="collection" :class="{ 'collection--list': compact }">
          <view v-for="plant in filtered" :key="plant.id" class="plant-card" role="button"
            :aria-label="'查看' + plant.name + '的植物档案'" @tap="openPage('detail', plant.id)">
            <view class="plant-card__media">
              <PlantPhoto v-if="plant.coverImage" :src="plant.coverImage" :alt="plant.name" ratio="square" />
              <image v-else class="plant-card__placeholder" :src="uiAssets.icons.leaf" mode="aspectFit" aria-hidden="true" />
            </view>
            <view class="plant-card__info">
              <text class="plant-card__name">{{ plant.name }}</text>
              <text v-if="plant.scientificName" class="plant-card__latin">{{ plant.scientificName }}</text>
              <view class="plant-card__care">
                <view class="plant-card__task-line">
                  <view class="plant-card__dot" :class="{ 'plant-card__dot--late': care.get(plant.id)?.status === '已逾期' }" />
                  <text class="plant-card__task">{{ archived ? '已归档' : care.get(plant.id)?.label || planStates.get(plant.id) || '未设置计划' }}</text>
                </view>
                <text v-if="!archived && care.get(plant.id)" class="plant-card__status" :class="{ 'plant-card__status--late': care.get(plant.id)?.status === '已逾期' }">
                  {{ care.get(plant.id)?.date }} · {{ care.get(plant.id)?.status }}
                </text>
              </view>
            </view>
          </view>
        </view>

        <view class="preview-section">
          <button class="preview-toggle" @tap="showPreview = !showPreview">{{ showPreview ? '收起素材预览' : '查看植物素材预览' }}</button>
          <view v-if="showPreview" class="preview-content">
            <text class="preview-title">本地植物照片 · 素材预览</text>
            <view class="preview-grid">
              <view v-for="photo in previewPhotos" :key="photo.src" class="preview-card" :class="{ 'preview-card--cutout': photo.cutout }">
                <view class="preview-card__media">
                  <image :src="photo.src" :aria-label="photo.name" mode="aspectFit" lazy-load />
                </view>
                <text class="preview-card__name">{{ photo.name }}</text>
              </view>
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
const activeCount = computed(() => diary.activePlants.length)
const archivedCount = computed(() => diary.archivedPlants.length)
const locations = computed(() => ['', ...new Set(collection.value.map(item => item.location).filter(Boolean))])
const filtered = computed(() => filterPlants(collection.value, archived.value, search.value, location.value))
const summaryPhoto = computed(() => collection.value.find(plant => plant.coverImage)?.coverImage || '')
const openTaskCount = computed(() => diary.openTasks.length)
const overdueCount = computed(() => diary.openTasks.filter(task => task.dueAt < today.value).length)
const summarySub = computed(() => {
  if (archived.value) return '归档后仍可查看养护记录'
  if (!openTaskCount.value) return '今天没有待处理任务'
  return overdueCount.value ? openTaskCount.value + ' 项待办 · ' + overdueCount.value + ' 项已逾期' : openTaskCount.value + ' 项待办'
})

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

.plants {
  --plants-top-bg: linear-gradient(180deg, var(--sprout-bg) 0%, #f9e2d8 44%, var(--sprout-bg) 100%);
  padding: 0;
}
.plants.sprout-theme--dark { --plants-top-bg: linear-gradient(180deg, var(--sprout-bg) 0%, #3a221e 44%, var(--sprout-bg) 100%); }
.plants-state { padding: t.$space-5; }
.plants-content { display: flex; flex-direction: column; padding-bottom: 48rpx; padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); }

.plants-top { padding: 20rpx 24rpx 0; background: var(--plants-top-bg); }
.plants-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 20rpx; padding: 0 4rpx; }
.plants-heading__copy { display: flex; flex-direction: column; gap: 8rpx; min-width: 0; }
.plants-title { color: var(--sprout-text); font-size: 30px; font-weight: 800; line-height: 1.18; letter-spacing: -.02em; }
.plants-subtitle { color: var(--sprout-secondary); font-size: 12px; line-height: 1.5; }
.mode-pill {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  margin: 2rpx 0 0;
  padding: 0 26rpx;
  border: 1px solid var(--sprout-glass-line);
  border-radius: t.$button-radius;
  background: var(--sprout-glass);
  color: var(--sprout-primary);
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  box-shadow: var(--sprout-card-shadow), var(--sprout-highlight);
}
.mode-pill::after, .search-clear::after, .view-toggle::after, .preview-toggle::after, .summary-cta::after { border: 0; }

.soft-card {
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--sprout-glass-line);
  border-radius: t.$card-radius;
  background: var(--sprout-glass);
  box-shadow: var(--sprout-card-shadow), var(--sprout-highlight);
}

.summary-card { display: flex; align-items: center; justify-content: space-between; gap: 20rpx; margin-top: 28rpx; padding: 28rpx 30rpx; }
.summary-copy { display: flex; flex-direction: column; align-items: flex-start; gap: 2rpx; min-width: 0; }
.summary-label { color: var(--sprout-secondary); font-size: 13px; font-weight: 600; line-height: 1.4; }
.summary-count { display: flex; align-items: baseline; gap: 8rpx; margin-top: 2rpx; }
.summary-number { color: var(--sprout-text); font-size: 48px; font-weight: 800; line-height: 1; letter-spacing: -.04em; }
.summary-unit { color: var(--sprout-secondary); font-size: 15px; font-weight: 600; line-height: 1; }
.summary-sub { margin-top: 8rpx; color: var(--sprout-secondary); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; }
.summary-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  margin: 18rpx 0 0;
  padding: 0 24rpx;
  border-radius: t.$button-radius;
  background: linear-gradient(100deg, var(--sprout-primary), var(--sprout-primary-deep));
  color: var(--sprout-on-primary);
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  box-shadow: 0 12rpx 26rpx -16rpx rgba(120, 50, 42, .62);
}
.summary-cta:active { transform: scale(.97); opacity: .86; }
.summary-photo {
  flex: 0 0 200rpx;
  width: 200rpx;
  height: 200rpx;
  overflow: hidden;
  border: 6rpx solid rgba(255, 255, 255, .6);
  border-radius: 50%;
  background: var(--sprout-surface-soft);
  box-shadow: 0 16rpx 32rpx -20rpx rgba(120, 50, 42, .45);
}
.summary-photo :deep(.photo) { border-radius: 50%; }
.summary-photo__fallback { display: block; width: 100%; height: 100%; padding: 48rpx; box-sizing: border-box; }

.plants-body { display: flex; flex-direction: column; gap: 24rpx; padding: 28rpx 24rpx 0; }

.plants-search { display: flex; align-items: center; gap: 14rpx; min-height: 96rpx; padding: 0 26rpx; border: 1px solid var(--sprout-border); border-radius: t.$button-radius; background: var(--sprout-surface); box-shadow: var(--sprout-card-shadow); }
.search-icon { flex: 0 0 34rpx; width: 34rpx; height: 34rpx; opacity: .8; }
.plants-search input { flex: 1; min-width: 0; min-height: 44px; font-size: 14px; color: var(--sprout-text); }
.search-clear { display: inline-flex; flex: none; align-items: center; justify-content: center; min-height: 44px; margin: 0 -12rpx 0 0; padding: 0 12rpx; background: transparent; color: var(--sprout-primary); font-size: 13px; font-weight: 600; line-height: 1; }

.locations-scroll { width: 100%; margin: 0 -24rpx; padding: 0 24rpx; box-sizing: border-box; white-space: nowrap; }
.locations { display: inline-flex; gap: 14rpx; padding-bottom: 2rpx; }
.location-chip {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  margin: 0;
  padding: 0 28rpx;
  border: 1px solid var(--sprout-border);
  border-radius: t.$button-radius;
  background: var(--sprout-surface);
  color: var(--sprout-secondary);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}
.location-chip--selected { border-color: var(--sprout-primary); background: var(--sprout-primary); color: var(--sprout-on-primary); box-shadow: 0 12rpx 24rpx -16rpx rgba(120, 50, 42, .6); }
.location-chip:active { opacity: .8; }

.collection-bar { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; min-height: 44px; }
.collection-count { color: var(--sprout-secondary); font-size: 12px; font-weight: 600; line-height: 1.4; white-space: nowrap; }
.view-toggle { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; margin: 0; padding: 0 4rpx; background: transparent; color: var(--sprout-primary); font-size: 13px; font-weight: 700; line-height: 1; white-space: nowrap; }

.collection { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24rpx 18rpx; align-items: start; }
.collection--list { grid-template-columns: minmax(0, 1fr); gap: 20rpx; }

.plant-card {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12rpx;
  border: 1px solid var(--sprout-glass-line);
  border-radius: t.$card-radius;
  background: var(--sprout-glass);
  box-shadow: var(--sprout-card-shadow), var(--sprout-highlight);
  transition: opacity t.$motion-press ease, transform t.$motion-press ease;
}
.plant-card:active { opacity: .82; transform: scale(.985); }
.plant-card__media { width: 100%; overflow: hidden; border-radius: 36rpx; background: var(--sprout-surface-soft); }
.plant-card__media :deep(.photo) { border-radius: 36rpx; }
.plant-card__placeholder { display: block; width: 100%; aspect-ratio: 1 / 1; padding: 28%; box-sizing: border-box; }
.plant-card__info { display: flex; flex-direction: column; gap: 6rpx; min-width: 0; padding: 16rpx 8rpx 6rpx; }
.plant-card__name { color: var(--sprout-text); font-size: 15px; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
.plant-card__latin { color: var(--sprout-secondary); font-family: Georgia, "Times New Roman", serif; font-size: 12px; font-style: italic; line-height: 1.4; overflow-wrap: anywhere; }
.plant-card__care { display: flex; flex-direction: column; gap: 4rpx; margin-top: 4rpx; }
.plant-card__task-line { display: flex; align-items: center; gap: 8rpx; min-width: 0; }
.plant-card__dot { flex: 0 0 10rpx; width: 10rpx; height: 10rpx; border-radius: 50%; background: var(--sprout-accent); }
.plant-card__dot--late { background: var(--sprout-warning); }
.plant-card__task { color: var(--sprout-secondary); font-size: 12px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.plant-card__status { color: var(--sprout-muted); font-size: 12px; line-height: 1.4; overflow-wrap: anywhere; }
.plant-card__status--late { color: var(--sprout-warning); font-weight: 700; }

.collection--list .plant-card { flex-direction: row; align-items: center; gap: 20rpx; padding: 14rpx; }
.collection--list .plant-card__media { flex: 0 0 184rpx; width: 184rpx; }
.collection--list .plant-card__info { flex: 1; padding: 4rpx 6rpx 4rpx 0; }

.preview-section { display: flex; flex-direction: column; gap: 18rpx; margin-top: 10rpx; padding-top: 28rpx; border-top: 1px solid var(--sprout-border); }
.preview-toggle { display: inline-flex; align-self: flex-start; align-items: center; justify-content: center; min-height: 44px; margin: 0; padding: 0 4rpx; background: transparent; color: var(--sprout-secondary); font-size: 12px; font-weight: 600; line-height: 1; }
.preview-content { display: flex; flex-direction: column; gap: 18rpx; }
.preview-title { color: var(--sprout-secondary); font-size: 12px; line-height: 1.4; }
.preview-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20rpx 16rpx; }
.preview-card { display: flex; flex-direction: column; gap: 8rpx; min-width: 0; }
.preview-card__media { width: 100%; aspect-ratio: 1 / 1; overflow: hidden; border-radius: 28rpx; background: var(--sprout-surface-soft); }
.preview-card__media image { display: block; width: 100%; height: 100%; }
.preview-card__name { color: var(--sprout-secondary); font-size: 12px; line-height: 1.4; overflow-wrap: anywhere; }
.preview-card--cutout .preview-card__media { background: transparent; }
</style>
