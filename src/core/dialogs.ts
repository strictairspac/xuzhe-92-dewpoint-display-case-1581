import { reactive } from 'vue'

/** 全局校准对话框的打开状态：任何页面的队列行/记录表都可唤起 */
export const dialogs = reactive({
  calibrationPointId: '',
})

export function openCalibration(pointId: string) {
  dialogs.calibrationPointId = pointId
}

export function closeCalibration() {
  dialogs.calibrationPointId = ''
}
