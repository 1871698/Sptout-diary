<template>
  <view class="empty" :class="'empty--' + state" aria-live="polite">
    <view class="empty__mark" aria-hidden="true">
      <image v-if="state === 'empty'" class="empty__mark-icon" :src="uiAssets.icons.leaf" mode="aspectFit" />
      <text v-else>{{ state === 'error' ? '!' : '…' }}</text>
    </view>
    <text class="empty__title">{{ title }}</text>
    <text v-if="description" class="empty__description">{{ description }}</text>
    <CareActionButton class="empty__action" v-if="actionLabel && state !== 'loading'" :label="actionLabel" variant="secondary" @press="$emit('action')" />
  </view>
</template>

<script setup lang="ts">
import { uiAssets } from '../config/uiAssets'
import CareActionButton from './CareActionButton.vue'
withDefaults(defineProps<{ title: string; description?: string; actionLabel?: string; state?: 'empty' | 'loading' | 'error' }>(), { state: 'empty' })
defineEmits<{ action: [] }>()
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.empty { display: block; box-sizing: border-box; width: 100%; padding: t.$space-8 t.$space-4; text-align: center; background: var(--sprout-surface); border-radius: t.$feature-radius; }
.empty__mark {
  display: flex; align-items: center; justify-content: center;
  width: 72rpx; height: 72rpx; margin: 0 auto t.$space-2; border-radius: 50%;
  color: var(--sprout-text); background: var(--sprout-surface-soft);
  font-weight: 700;
}
.empty__mark-icon { width: 36rpx; height: 36rpx; }
.empty--error .empty__mark { color: var(--sprout-error); background: var(--sprout-error-bg); }
.empty__title { display: block; width: 100%; font-weight: 700; }
.empty__description { display: block; width: 100%; margin-top: t.$space-1; color: var(--sprout-secondary); }
.empty--error .empty__title { color: var(--sprout-error); }
.empty__action { display: block; margin: 16rpx auto 0; }
</style>

