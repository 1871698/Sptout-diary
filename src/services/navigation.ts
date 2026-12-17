import { cloudConfigured, CloudDiaryError, resolvePhoto, uploadCloudPhoto } from '../repositories/cloudDiary'

export function openPage(page: string, id = '', query = '') {
  uni.navigateTo({ url: '/pages/' + page + '/index?id=' + encodeURIComponent(id) + query })
}
export function saveLocalPhoto(path: string) {
  return new Promise<string>((resolve, reject) => {
    uni.saveFile({
      tempFilePath: path,
      success: result => resolve(result.savedFilePath),
      fail: reject,
    })
  })
}

export function saveDiaryPhoto(path: string) {
  return cloudConfigured ? uploadCloudPhoto(path) : saveLocalPhoto(path)
}

export function photoSaveMessage(error: unknown) {
  if (error instanceof CloudDiaryError && error.code === 'IMAGE_LIMIT') return '照片超过 384 KiB，请选择较小的图片'
  if (error instanceof CloudDiaryError && error.code === 'IMAGE_TYPE') return '请选择 JPEG、PNG 或 WebP 图片'
  return '照片保存失败，表单内容已保留'
}

export async function previewDiaryPhoto(photo: string) {
  try {
    uni.previewImage({ urls: [await resolvePhoto(photo)] })
  } catch {
    uni.showToast({ title: '无法读取照片，请重试', icon: 'none' })
  }
}
