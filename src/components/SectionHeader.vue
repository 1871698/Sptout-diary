<template>
  <view class="section">
    <view class="section__copy">
      <text class="section__title">{{ title }}</text>
      <text v-if="description" class="section__description">{{ description }}</text>
    </view>
    <CareActionButton v-if="actionLabel" :label="actionLabel" variant="secondary" @press="$emit('action')" />
  </view>
</template>

<script setup lang="ts">
import CareActionButton from './CareActionButton.vue'
defineProps<{ title: string; description?: string; actionLabel?: string }>()
defineEmits<{ action: [] }>()
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.section { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: t.$space-2; }
.section__copy { display: flex; flex-direction: column; min-width: 0; }
.section__title { font-size: t.$type-section; font-weight: 700; }
.section__description { color: var(--sprout-secondary); font-size: 13px; }
</style>
