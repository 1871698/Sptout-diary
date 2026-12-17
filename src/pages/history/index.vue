<template>
  <view class="sprout-theme sprout-page sheet" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <text v-if="diary.initialLoading" class="muted">正在读取云端数据…</text>
    <template v-else>
    <SectionHeader title="养护历史" />
    <view class="field"><picker :range="filters" :value="filters.indexOf(filter)" @change="filter = filters[Number($event.detail.value)]"><view>{{ filter }}</view></picker></view>
    <CareTimeline :entries="entries" @photo="preview" />
    </template>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../../stores/diary'
import { computed, ref } from 'vue'
import { previewDiaryPhoto } from '../../services/navigation'
import { onLoad } from '@dcloudio/uni-app'
import { timeline, timelineFilters, type TimelineFilter } from '../../services/careTimeline'
import SectionHeader from '../../components/SectionHeader.vue'
import CareTimeline from '../../components/CareTimeline.vue'
const id = ref('')
const filters = timelineFilters
const filter = ref<TimelineFilter>('全部记录')
onLoad(query => { id.value = query?.id || ''; if (query?.filter === encodeURIComponent('成长照片') || query?.filter === '成长照片') filter.value = '成长照片' })
const entries = computed(() => id.value ? timeline(diary.data, { plantId: id.value, filter: filter.value }) : [])
const preview = previewDiaryPhoto
const diary = useDiary()
</script>
