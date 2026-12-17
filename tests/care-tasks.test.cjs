const assert = require('node:assert/strict')
const fs = require('node:fs')
const { test } = require('node:test')
const ts = require('typescript')

require.extensions['.ts'] = (module, path) => {
  const source = fs.readFileSync(path, 'utf8')
  const options = { compilerOptions: { module: ts.ModuleKind.CommonJS } }
  module._compile(ts.transpileModule(source, options).outputText, path)
}

const { createPinia, setActivePinia } = require('pinia')
const { dayKey } = require('../src/domain/diary.ts')
const { useDiary } = require('../src/stores/diary.ts')
const {
  newPlan, generateTasks, nextCycleDate, resolveTask, taskDisplayStatus,
} = require('../src/services/careTasks.ts')

function fixture(due = '2024-03-09') {
  const plant = { id: 'plant', name: '绿萝', archived: false }
  const plan = { ...newPlan(plant.id), nextDueAt: due }
  const data = { plants: [plant], plans: [plan], tasks: [], records: [], dark: false }
  data.tasks = generateTasks(data)
  return data
}

function check(date, taskId, id = 'entry') {
  return { id, plantId: 'plant', taskId, type: '土壤检查', date, time: '08:00',
    checkResult: '土壤仍湿', note: '暂缓浇水', photo: '' }
}

test('repeated generation keeps the same task for the open cycle', () => {
  const data = fixture()
  assert.equal(data.tasks.length, 1)
  assert.equal(generateTasks(data), data.tasks)
  const paused = { ...data, plans: [{ ...data.plans[0], enabled: false }] }
  assert.equal(resolveTask(paused, data.tasks[0].id, 'skipped'), undefined)
})

test('natural days cross leap day and DST, overdue is a display state', () => {
  assert.equal(nextCycleDate('2024-02-28', 2), '2024-03-01')
  assert.equal(nextCycleDate('2024-03-09', 2), '2024-03-11')
  assert.equal(nextCycleDate('2024-11-02', 2), '2024-11-04')
  const task = fixture().tasks[0]
  assert.equal(taskDisplayStatus(task, dayKey(new Date(2024, 2, 9, 23, 59))), 'pending')
  assert.equal(taskDisplayStatus(task, dayKey(new Date(2024, 2, 10, 0, 0))), 'overdue')
  assert.equal(task.status, 'pending')
})

test('postpone retains ID and does not create records', () => {
  const data = fixture()
  const id = data.tasks[0].id
  const now = new Date(2024, 2, 10)
  assert.equal(resolveTask(data, id, 'postponed', { now, dueAt: '2024-03-10' }), undefined)
  const patch = resolveTask(data, id, 'postponed', { now, dueAt: '2024-03-13' })
  assert.equal(patch.tasks[0].id, id)
  assert.equal(patch.tasks[0].scheduledAt, '2024-03-09')
  assert.equal(patch.tasks[0].status, 'postponed')
  assert.equal(patch.plans[0].nextDueAt, '2024-03-13')
  assert.equal(generateTasks({ ...data, ...patch }), patch.tasks)
  assert.equal(patch.records, undefined)
})

test('early completion and linked backfill calculate from actual action date', () => {
  const data = fixture()
  const id = data.tasks[0].id
  const early = resolveTask(data, id, 'completed', {
    now: new Date(2024, 2, 8), entry: check('2024-03-08', id),
  })
  assert.equal(early.plans[0].nextDueAt, '2024-03-15')
  assert.deepEqual(early.records.map(item => item.type), ['土壤检查'])
  const now = new Date(2024, 2, 12)
  const backfill = resolveTask(data, id, 'completed', { now, entry: check('2024-03-10', id) })
  assert.equal(backfill.plans[0].nextDueAt, '2024-03-17')
  assert.equal(resolveTask(data, id, 'completed', { now, entry: check('2024-03-08', id) }), undefined)
  assert.equal(resolveTask(data, id, 'completed', { now, entry: { ...check('2024-03-10', id), type: '浇水' } }), undefined)
})

test('skip writes no operation and opens the next cycle', () => {
  const data = fixture()
  const id = data.tasks[0].id
  const patch = resolveTask(data, id, 'skipped', { now: new Date(2024, 2, 12) })
  assert.equal(patch.records, undefined)
  assert.equal(patch.tasks[0].status, 'skipped')
  assert.equal(patch.plans[0].nextDueAt, '2024-03-19')
  assert.equal(generateTasks({ ...data, ...patch }).length, 2)
})

test('store migrates legacy plans and deduplicates record submissions across reloads', () => {
  let persisted = {
    plants: [{ id: 'plant', name: '绿萝' }],
    plans: [{ plantId: 'plant', type: '土壤检查', days: 7, due: dayKey(), reminder: '09:00', enabled: true }],
    records: [], dark: false,
  }
  global.uni = {
    getStorageSync: () => persisted,
    setStorageSync: (_, data) => { persisted = JSON.parse(JSON.stringify(data)) },
    showToast() {},
  }
  setActivePinia(createPinia())
  const diary = useDiary()
  const current = diary.openTasks[0]
  assert.equal(diary.data.plans[0].intervalDays, 7)
  assert.equal(diary.addRecord(check('2024-03-01', undefined, 'history')), true)
  assert.equal(diary.openTasks[0].id, current.id)
  assert.equal(diary.addRecord(check(dayKey(), current.id)), true)
  setActivePinia(createPinia())
  const reopened = useDiary()
  assert.equal(reopened.addRecord(check(dayKey(), current.id, 'retry')), true)
  assert.equal(reopened.data.records.length, 2)
  assert.equal(reopened.data.tasks.filter(item => item.status === 'completed').length, 1)
})
const { calendarMarks, growthError, monthView, timeline } = require('../src/services/careTimeline.ts')
const { saveLocalPhoto } = require('../src/services/navigation.ts')

test('month navigation crosses years and preserves leap-day selection keys', () => {
  assert.equal(monthView(2024, 0, -1).firstDay, '2023-12-01')
  assert.equal(monthView(2024, 11, 1).firstDay, '2025-01-01')
  assert.equal(monthView(2024, 1).days[28], '2024-02-29')
  assert.equal(monthView(2025, 1).days.length, 28)
})

test('calendar and plant timeline share chronological records across multiple plants', () => {
  const data = fixture('2024-03-10')
  data.plants[0].createdAt = new Date(2024, 2, 10, 9).toISOString()
  data.plants.push({ id: 'other', name: '龟背竹' })
  data.records = [
    check('2024-03-10', 'finished', 'checked'),
    { ...check('2024-03-10', undefined, 'growth'), type: '成长照片', photo: 'saved.jpg', heightCm: 14.5, leafCount: 0, time: '17:00' },
    { ...check('2024-03-10', undefined, 'watered'), plantId: 'other', type: '浇水', time: '12:30' },
    { ...check('2024-03-09', undefined, 'pruned'), type: '修剪', time: '20:00' },
  ]
  const events = timeline(data, { day: '2024-03-10' })
  assert.deepEqual(events.map(event => event.eventType), ['成长照片', '浇水', '新增植物', '土壤检查'])
  assert.match(events[0].note, /14.5 cm.*0 片/)
  assert.equal(events[1].photo, '')
  assert.equal(events[1].title, '龟背竹 · 浇水')
  assert.deepEqual(timeline(data, { plantId: 'plant', filter: '成长照片' }).map(event => event.id), [events[0].id])
  assert.deepEqual(timeline(data, { day: '2024-03-10', taskOnly: true }).map(event => event.id), ['record:checked'])
  assert.deepEqual(timeline(data, { day: '2024-03-11' }), [])
  const marks = calendarMarks(data, data.tasks)
  assert.ok(marks.pending.has('2024-03-10'))
  assert.ok(marks.completed.has('2024-03-10'))
  assert.ok(marks.recorded.has('2024-03-10'))
  assert.ok(marks.recorded.has('2024-03-09'))
  assert.equal(marks.pending.has('2024-03-11'), false)
  const empty = calendarMarks({ plants: [], records: [] }, [])
  assert.deepEqual([empty.pending.size, empty.completed.size, empty.recorded.size], [0, 0, 0])
})

test('growth measurements are optional and a photo save error can be retried', async () => {
  assert.equal(growthError({ photo: 'saved.jpg' }), '')
  assert.ok(growthError({ photo: '' }))
  assert.ok(growthError({ photo: 'saved.jpg', heightCm: -1 }))
  assert.ok(growthError({ photo: 'saved.jpg', leafCount: 0.5 }))
  const paths = []
  global.uni = {
    saveFile({ tempFilePath, success, fail }) {
      paths.push(tempFilePath)
      if (paths.length === 1) fail(new Error('disk full'))
      else success({ savedFilePath: 'saved.jpg' })
    },
  }
  await assert.rejects(saveLocalPhoto('temp.jpg'), /disk full/)
  assert.equal(await saveLocalPhoto('temp.jpg'), 'saved.jpg')
  assert.deepEqual(paths, ['temp.jpg', 'temp.jpg'])
})
