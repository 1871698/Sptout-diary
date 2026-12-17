<template>
  <button class="action" :class="['action--' + variant, { 'action--disabled': disabled || loading }]" :disabled="disabled || loading" :loading="loading" @tap.stop="press">{{ loading ? loadingLabel : label }}</button>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  label: string
  variant?: 'primary' | 'secondary' | 'danger'
  disabled?: boolean
  loading?: boolean
  loadingLabel?: string
}>(), { variant: 'primary', loadingLabel: '处理中…' })
const emit = defineEmits<{ press: [] }>()
function press() {
  if (!props.disabled && !props.loading) emit('press')
}
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.action {
  display: flex; align-items: center; justify-content: center;
  min-height: t.$touch; margin: 0; padding: t.$space-2 t.$space-4;
  border-radius: t.$button-radius; font-size: 16px; font-weight: 700; line-height: 1.3;
  background: var(--sprout-primary); color: var(--sprout-on-primary);
  box-shadow: 0 12rpx 26rpx -16rpx rgba(120, 50, 42, .62);
  transition: opacity t.$motion-press ease, transform t.$motion-press ease;
}
.action::after { border: 0; }
.action:active { opacity: .86; transform: scale(.97); }
.action--secondary { background: var(--sprout-surface-soft); color: var(--sprout-text); border: 1px solid var(--sprout-border); box-shadow: none; }
.action--danger { background: var(--sprout-error-bg); color: var(--sprout-error); box-shadow: none; }
.action--disabled, .action--disabled:active { opacity: 1; transform: none; background: var(--sprout-disabled-bg); color: var(--sprout-disabled); box-shadow: none; }
</style>
