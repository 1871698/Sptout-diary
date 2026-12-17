<template>
  <view class="sprout-theme sprout-page sheet" :class="{ 'sprout-theme--dark': diary.data.dark }">
    <text v-if="diary.initialLoading" class="muted">正在读取云端数据…</text>
    <template v-else>
    <CareRecordForm v-if="query" :query="query" mode="observation" />
    </template>
  </view>
</template>

<script setup lang="ts">
import { useDiary } from '../../stores/diary'
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import CareRecordForm from '../../components/CareRecordForm.vue'
const query = ref<Record<string, string | undefined>>()
onLoad(options => { query.value = options || {} })
const diary = useDiary()
</script>
