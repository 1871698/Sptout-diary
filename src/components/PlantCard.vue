<template>
  <view class="plant" :class="{ 'plant--compact': compact }" role="button" :aria-label="'查看' + name" @tap="$emit('open')">
    <PlantPhoto :src="photo" :alt="name" :ratio="compact ? 'thumbnail' : 'square'" />
    <view class="plant__info">
      <text class="plant__name">{{ name }}</text>
      <text v-if="location" class="plant__location">{{ location }}</text>
      <StatusBadge v-if="status" :label="status" :tone="tone" />
    </view>
  </view>
</template>

<script setup lang="ts">
import PlantPhoto from './PlantPhoto.vue'
import StatusBadge from './StatusBadge.vue'

defineProps<{ name: string; location?: string; photo?: string; status?: string; tone?: 'neutral' | 'success' | 'warning' | 'error' | 'disabled'; compact?: boolean }>()
defineEmits<{ open: [] }>()
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.plant { min-width: 0; padding: t.$space-2; background: var(--sprout-surface); border: 1px solid var(--sprout-border); border-radius: t.$card-radius; box-shadow: var(--sprout-card-shadow); }
.plant--compact { display: flex; align-items: center; gap: t.$space-3; }
.plant__info { min-width: 0; display: flex; flex-direction: column; gap: t.$space-1; padding: t.$space-2; }
.plant__name { font-weight: 700; overflow-wrap: anywhere; }
.plant__location { color: var(--sprout-secondary); font-size: t.$type-caption; }
</style>
