<template>
  <view class="task">
    <view class="task__summary">
      <PlantPhoto :src="photo" :alt="plantName" ratio="thumbnail" />
      <view class="task__details">
        <text class="task__name">{{ plantName }}</text>
        <text>{{ taskName }}</text>
        <StatusBadge :label="dueLabel" :tone="tone" />
      </view>
    </view>
    <view v-if="!resolved" class="task__actions">
      <CareActionButton :label="actionLabel" :disabled="disabled" :loading="loading" @press="$emit('record')" />
      <CareActionButton label="更多" variant="secondary" :disabled="disabled || loading" @press="$emit('more')" />
    </view>
  </view>
</template>

<script setup lang="ts">
import PlantPhoto from './PlantPhoto.vue'
import StatusBadge from './StatusBadge.vue'
import CareActionButton from './CareActionButton.vue'

withDefaults(defineProps<{
  plantName: string; taskName: string; dueLabel: string; photo?: string
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'disabled'
  actionLabel?: string; resolved?: boolean; disabled?: boolean; loading?: boolean
}>(), { actionLabel: '记录检查' })
defineEmits<{ record: []; more: [] }>()
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.task { padding: t.$space-4; border: 1px solid var(--sprout-border); border-radius: t.$card-radius; background: var(--sprout-surface); box-shadow: var(--sprout-card-shadow); }
.task__summary, .task__actions { display: flex; flex-wrap: wrap; gap: t.$space-3; }
.task__details { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: t.$space-1; overflow-wrap: anywhere; }
.task__name { font-weight: 700; }
.task__actions { margin-top: t.$space-3; }
</style>
