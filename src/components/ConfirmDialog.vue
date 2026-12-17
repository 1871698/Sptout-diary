<template>
  <view v-if="open" class="dialog">
    <view class="dialog__backdrop" @touchmove.stop.prevent @tap="close" />
    <view class="dialog__panel" role="dialog" aria-modal="true" :aria-label="title">
      <text class="dialog__title">{{ title }}</text>
      <text v-if="description" class="dialog__copy">{{ description }}</text>
      <text v-if="error" class="dialog__error" aria-live="polite">{{ error }}</text>
      <view class="dialog__actions">
        <CareActionButton :label="cancelLabel" variant="secondary" :disabled="loading" @press="close" />
        <CareActionButton :label="confirmLabel" :variant="danger ? 'danger' : 'primary'" :loading="loading" @press="$emit('confirm')" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import CareActionButton from './CareActionButton.vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  description?: string
  error?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
}>(), { confirmLabel: '确认', cancelLabel: '取消' })
const emit = defineEmits<{ confirm: []; cancel: [] }>()

function close() {
  if (!props.loading) emit('cancel')
}
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.dialog { position: fixed; inset: 0; z-index: 100; box-sizing: border-box; display: flex; align-items: center; justify-content: center; padding: t.$space-5; padding-bottom: calc(#{t.$space-5} + env(safe-area-inset-bottom)); }
.dialog__backdrop { position: absolute; inset: 0; background: rgba(32, 18, 15, .48); }
.dialog__panel { position: relative; box-sizing: border-box; width: 100%; max-width: 360px; max-height: 100%; overflow-y: auto; padding: t.$space-6; border-radius: t.$feature-radius; background: var(--sprout-surface); }
.dialog__title, .dialog__copy, .dialog__error { display: block; }
.dialog__title { font-size: 18px; font-weight: 700; }
.dialog__copy, .dialog__error { margin-top: t.$space-2; color: var(--sprout-secondary); }
.dialog__error { color: var(--sprout-error); }
.dialog__actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: t.$space-2; margin-top: t.$space-5; }
</style>
