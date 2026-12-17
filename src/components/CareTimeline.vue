<template>
  <view class="timeline">
    <EmptyState v-if="!entries.length" :title="emptyLabel" />
    <view v-for="entry in entries" :key="entry.id" class="timeline__entry">
      <text class="timeline__title">{{ entry.title }}</text>
      <text class="timeline__date">{{ entry.dateLabel }}</text>
      <text v-if="entry.note">{{ entry.note }}</text>
      <view v-if="entry.photo" role="button" aria-label="查看记录照片" @tap="$emit('photo', entry.photo)">
        <PlantPhoto :src="entry.photo" :alt="entry.title" ratio="natural" />
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import EmptyState from './EmptyState.vue'
import PlantPhoto from './PlantPhoto.vue'

interface TimelineEntry {
  id: string
  title: string
  dateLabel: string
  note?: string
  photo?: string
}
withDefaults(defineProps<{ entries: TimelineEntry[]; emptyLabel?: string }>(), { emptyLabel: '还没有养护记录' })
defineEmits<{ photo: [src: string] }>()
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.timeline, .timeline__entry { display: flex; flex-direction: column; gap: t.$space-2; }
.timeline__entry { padding: t.$space-3 0 t.$space-3 t.$space-4; border-left: 2px solid var(--sprout-accent); overflow-wrap: anywhere; }
.timeline__title { font-weight: 700; }
.timeline__date { font-size: 13px; color: var(--sprout-secondary); }
</style>
