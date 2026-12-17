<template>
  <view class="sprout-theme sprout-page profile" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <view class="profile-heading">
      <text class="profile-title">MY PROFILE</text>
      <text class="muted">我的植物生活</text>
    </view>

    <view class="identity">
      <image class="identity-leaves" :src="uiAssets.homeDecoration.silverDollar" mode="aspectFit" aria-hidden="true" />
      <view class="identity-header">
        <view class="avatar"><image :src="icons.sprout" mode="aspectFit" aria-hidden="true" /></view>
        <view class="identity-copy">
          <text class="identity-name">访客</text>
          <StatusBadge :label="diary.mode === 'local' ? '本地演示模式' : '微信云开发'" :tone="diary.mode === 'local' ? 'warning' : 'neutral'" />
        </view>
      </view>
      <view class="stats">
        <view v-for="stat in stats" :key="stat.label" class="stat">
          <image :src="stat.icon" mode="aspectFit" aria-hidden="true" />
          <text class="stat-value">{{ ready ? stat.value : '—' }}</text>
          <text>{{ stat.label }}</text>
        </view>
      </view>
    </view>

    <view class="group">
      <view class="group-title"><text>我的养护</text><text class="eyebrow">MY GARDEN</text></view>
      <view v-if="diary.initialLoading" class="detail">正在读取养护数据…</view>
      <view v-else-if="diary.loadError" class="detail">读取养护数据失败，可在数据管理中刷新。</view>
      <view class="features">
        <picker v-for="feature in features" :key="feature.title" :range="plants" range-key="name"
          :disabled="!ready || !plants.length" @change="viewHistory($event, feature.growth)">
          <view class="feature">
            <image class="feature-image" :src="feature.image" mode="aspectFit" />
            <text class="feature-title">{{ feature.title }}</text>
            <text class="muted">{{ feature.description }}</text>
          </view>
        </picker>
      </view>
      <text v-if="ready && !plants.length" class="muted">添加植物后可查看养护记录和成长相册。</text>
    </view>

    <view class="group">
      <view class="group-title"><text>偏好设置</text><text class="eyebrow">SETTINGS</text></view>
      <view class="settings">
        <view v-for="item in settings" :key="item.id" class="setting">
          <view v-if="item.id === 'theme'" class="setting-row">
            <image class="setting-icon" :src="item.icon" mode="aspectFit" />
            <text class="setting-label">{{ item.label }}</text>
            <switch :checked="diary.data.dark" :disabled="!ready || diary.saving" color="#AD443D" aria-label="深色主题" @change="changeTheme" />
          </view>
          <button v-else class="setting-row setting-button" :aria-expanded="expanded === item.id" @tap="expanded = expanded === item.id ? '' : item.id">
            <image class="setting-icon" :src="item.icon" mode="aspectFit" />
            <text class="setting-label">{{ item.label }}</text>
            <text class="muted">{{ expanded === item.id ? '⌄' : '›' }}</text>
          </button>
          <view v-if="expanded === item.id" class="detail">
            <text v-if="item.id === 'reminder'">通过「今日」查看到期任务。提醒时间在单株养护计划中设置，微信消息尚未接入。</text>
            <template v-if="item.id === 'data'">
              <text>{{ diary.mode === 'local' ? '当前为本地演示模式。' : diary.loadError ? '云端连接失败，请重试。' : '档案与照片按微信账号存储。' }}</text>
              <text>JSON 备份包含档案和记录。照片文件需通过各自的存储方式访问。</text>
              <CareActionButton label="复制数据备份" variant="secondary" :disabled="!ready" @press="backup" />
              <CareActionButton v-if="diary.mode === 'cloud'" label="刷新云端数据" variant="secondary" :disabled="diary.saving || diary.initialLoading" @press="diary.reload" />
            </template>
            <text v-if="item.id === 'about'">让每一株植物，都被温柔照顾。</text>
          </view>
        </view>
      </view>
    </view>

    <view class="brand muted">
      <text>一盆四季 · Sprout Diary</text>
      <text>Grow slowly, live gently.</text>
      <text>v{{ version }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useDiary } from '../../stores/diary'
import { dayKey } from '../../domain/diary'
import { openPage } from '../../services/navigation'
import { uiAssets } from '../../config/uiAssets'
import manifest from '../../manifest.json'
import StatusBadge from '../../components/StatusBadge.vue'
import CareActionButton from '../../components/CareActionButton.vue'

const diary = useDiary()
const { icons } = uiAssets
const version = manifest.versionName
const expanded = ref('')
const today = ref(dayKey())
onShow(() => { today.value = dayKey() })

const ready = computed(() => !diary.initialLoading && !diary.loadError)
const plants = computed(() => diary.data.plants.filter(plant => !plant.deletedAt))
const features = [
  { title: '养护记录', description: '回顾每一次照料', image: '/static/assets/plants/other/watering-can.png', growth: false },
  { title: '成长相册', description: '收藏生长的瞬间', image: '/static/assets/plants/other/growth-diary.jpg', growth: true },
]
const settings = [
  { id: 'reminder', label: '养护提醒', icon: icons.calendar },
  { id: 'theme', label: '深色主题', icon: icons.sun },
  { id: 'data', label: '数据管理', icon: icons.settings },
  { id: 'about', label: '关于一盆四季', icon: icons.leaf },
]

function validDate(value: string) {
  const timestamp = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value && value <= today.value
}

const companionship = computed(() => {
  const dates = plants.value.map(plant => {
    if (validDate(plant.plantedAt)) return plant.plantedAt
    const created = new Date(plant.createdAt)
    return Number.isFinite(created.getTime()) ? dayKey(created) : ''
  }).filter(validDate).sort()
  if (!dates.length) return '—'
  return (Date.parse(today.value) - Date.parse(dates[0])) / 86_400_000 + 1
})
const stats = computed(() => [
  { label: '在养植物', icon: icons.leaf, value: diary.activePlants.length },
  { label: '实际养护', icon: icons.moisture, value: diary.data.records.filter(record => record.type !== '成长照片').length },
  { label: '陪伴天数', icon: icons.calendar, value: companionship.value },
])

function viewHistory(event: { detail: { value: string | number } }, growth: boolean) {
  const plant = plants.value[Number(event.detail.value)]
  if (plant) openPage('history', plant.id, growth ? '&filter=' + encodeURIComponent('成长照片') : '')
}

async function changeTheme(event: Event) {
  const { value } = (event as CustomEvent<{ value: boolean }>).detail
  if (!await diary.commit({ dark: value })) uni.showToast({ title: '主题保存失败', icon: 'none' })
}

function backup() {
  uni.setClipboardData({
    data: JSON.stringify(diary.data),
    fail() { uni.showToast({ title: '备份复制失败', icon: 'none' }) },
  })
}
</script>

<style scoped lang="scss">
@use '../../styles/tokens' as t;

.profile { display: flex; flex-direction: column; gap: 28rpx; padding: 32rpx; }
.profile:not(.sprout-theme--dark) { background: var(--sprout-bg); }
.profile-heading, .identity-copy, .stat, .group, .feature, .detail, .brand { display: flex; flex-direction: column; }
.profile-heading, .brand { align-items: center; text-align: center; gap: 6rpx; }
.profile-title { font: 29px/1.25 Georgia, serif; letter-spacing: 2px; color: var(--sprout-primary); }
.identity { position: relative; border-radius: t.$feature-radius; overflow: hidden; padding: 32rpx; background: linear-gradient(135deg, #6a2b25, #b34a3f 58%, #d47465); color: #fff7f1; }
.identity-header { position: relative; display: flex; align-items: center; gap: 20rpx; }
.identity-leaves { position: absolute; width: 210rpx; height: 210rpx; right: -15rpx; top: -40rpx; opacity: .24; }
.avatar { width: 104rpx; height: 104rpx; border-radius: 50%; display: grid; place-items: center; background: #f7e9e2; }
.avatar image { width: 52rpx; height: 52rpx; }
.identity-copy { align-items: flex-start; gap: 8rpx; }
.identity-name { font-size: 17px; font-weight: 700; }
.stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid rgba(247, 245, 237, .32); margin-top: 24rpx; padding-top: 22rpx; }
.stat { align-items: center; gap: 4rpx; font-size: 12px; }
.stat image { width: 32rpx; height: 32rpx; filter: brightness(0) invert(1); }
.stat-value { font-size: 24px; line-height: 1.2; font-weight: 700; }
.group { gap: 16rpx; }
.group-title { display: flex; align-items: baseline; justify-content: space-between; font-size: 17px; font-weight: 700; }
.eyebrow { font-size: 12px; font-weight: 400; color: var(--sprout-secondary); }
.features { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx; }
.feature, .settings { background: var(--sprout-surface); border-radius: t.$feature-radius; }
.feature { gap: 6rpx; padding: 20rpx; }
.feature:active { opacity: .78; }
.feature-image { display: block; width: 100%; height: 174rpx; border-radius: 20rpx; background: #fff; }
.feature-title { font-size: 16px; font-weight: 700; }
.muted, .detail { font-size: 13px; color: var(--sprout-secondary); }
.settings { padding: 0 20rpx; }
.setting + .setting { border-top: 1px solid var(--sprout-border); }
.setting-row { display: flex; align-items: center; gap: 16rpx; min-height: 96rpx; }
.setting-button { width: 100%; margin: 0; padding: 0; background: transparent; color: inherit; text-align: left; font-size: inherit; }
.setting-button::after { border: 0; }
.setting-label { flex: 1; font-size: 15px; }
.setting-icon { box-sizing: border-box; flex: none; width: 64rpx; height: 64rpx; padding: 16rpx; border-radius: 16rpx; background: var(--sprout-surface-soft); }
.detail { gap: 12rpx; padding: 0 0 20rpx; }
.brand { font-size: 12px; }
</style>

