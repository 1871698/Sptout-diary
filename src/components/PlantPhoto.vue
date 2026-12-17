<template>
  <view class="photo" :class="'photo--' + ratio">
    <image v-if="displaySrc && state !== 'error'" class="photo__image" :src="displaySrc" :mode="ratio === 'natural' ? 'widthFix' : fit" :aria-label="alt" @load="state = 'ready'" @error="fail" />
    <text v-if="state !== 'ready'" class="photo__placeholder">{{ state === 'error' ? '照片加载失败' : state === 'loading' ? '照片加载中…' : '暂无照片' }}</text>
  </view>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { isCloudPhoto, resolvePhoto } from '../repositories/cloudDiary'

const props = withDefaults(defineProps<{ src?: string; alt?: string; fit?: 'aspectFit' | 'aspectFill'; ratio?: 'square' | 'cover' | 'thumbnail' | 'natural' }>(), { alt: '植物照片', ratio: 'square', fit: 'aspectFill' })
const emit = defineEmits<{ error: [] }>()
const state = ref<'empty' | 'loading' | 'ready' | 'error'>('empty')
const displaySrc = ref('')
watch(() => props.src, async (src, _, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  displaySrc.value = ''
  state.value = src ? 'loading' : 'empty'
  if (!src) return
  if (!isCloudPhoto(src)) { displaySrc.value = src; return }
  try {
    const path = await resolvePhoto(src)
    if (current) displaySrc.value = path
  } catch {
    if (current) fail()
  }
}, { immediate: true })
function fail() {
  state.value = 'error'
  emit('error')
}
</script>

<style scoped lang="scss">
@use '../styles/tokens' as t;
.photo { position: relative; overflow: hidden; width: 100%; background: var(--sprout-surface-soft); border-radius: t.$button-radius; }
.photo--square { height: 0; padding-bottom: 100%; }
.photo--cover { height: 0; padding-bottom: 75%; }
.photo--thumbnail { width: 56px; height: 56px; flex: none; }
.photo--natural { min-height: 44px; }
.photo__image { position: absolute; inset: 0; width: 100%; height: 100%; }
.photo--natural .photo__image { position: relative; display: block; height: auto; }
.photo__placeholder { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 13px; color: var(--sprout-muted); background: var(--sprout-surface-soft); }
</style>
