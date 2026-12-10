import { label } from '@/views/manager/report-parts'

const entityAliases: Record<string, string> = {
  import_academic_faculty_v2: 'faculty',
  import_academic_semester_v1: 'semester',
  import_academic_course_v1: 'course',
}

export function viewerEntityLabel(entity: string) {
  const key = entityAliases[entity] ?? entity
  const businessLabel = label(key)
  return businessLabel === key ? 'Chưa có tên diễn giải' : businessLabel
}

export function viewerDatasetLabel(name: string, entity: string) {
  const knownLabel = label(entityAliases[name] ?? name)
  if (knownLabel !== name && knownLabel !== 'Chưa có tên diễn giải') return knownLabel
  const technicalName = /[_./]|^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
  return !name.trim() || (technicalName.test(name) && !/\s/.test(name))
    ? viewerEntityLabel(entity)
    : name
}
