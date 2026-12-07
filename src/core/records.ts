import type { Item } from './types'

export function groupNames(items: Item[]): string[] {
  return [...new Set(items.map(item => item.group))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function matchingRecords(items: Item[], query: string, group: string) {
  const term = query.trim().toLocaleLowerCase()
  return items.filter(item => {
    if (group && item.group !== group) return false
    if (!term) return true
    const readingText = item.readings.flatMap(reading => [
      reading.id,
      reading.round,
      reading.sampledAt,
      reading.note ?? '',
      ...Object.values(reading.values).map(String),
    ])
    const content = [item.id, item.name, item.group, item.note, ...readingText]
    return content.some(value => String(value).toLocaleLowerCase().includes(term))
  })
}
