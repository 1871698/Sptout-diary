<template>
  <text class="badge" :class="'badge--' + tone">{{ label }}</text>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ label: string; tone?: 'neutral' | 'success' | 'warning' | 'error' | 'disabled' }>(), { tone: 'neutral' })
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.badge { display: inline-block; align-self: flex-start; padding: t.$space-1 t.$space-2; border-radius: 999px; font-size: 14px; background: var(--sprout-bg); color: var(--sprout-secondary); }
.badge--success { background: var(--sprout-success-bg); color: var(--sprout-success); }
.badge--warning { background: var(--sprout-warning-bg); color: var(--sprout-warning); }
.badge--error { background: var(--sprout-error-bg); color: var(--sprout-error); }
.badge--disabled { background: var(--sprout-disabled-bg); color: var(--sprout-disabled); }
</style>
