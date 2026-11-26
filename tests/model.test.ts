import assert from 'node:assert/strict';
import test from 'node:test';
import { dateKey, makeEntry, recordFor, saveRecord, seed, setStudent, sortedStudents } from '../src/model.ts';

test('daily records stay unique and remain editable after roster changes', () => {
  const date = dateKey(new Date(2026, 0, 4, 1));
  const students = sortedStudents(seed.classes[0].students);
  assert.equal(date, '2026-01-04');
  assert.deepEqual(students.map(student => student.name), ['Aanya Shah', 'Kabir Rao', 'Meera Nair', 'Vihaan Sen']);
  const record = { classId: '8a', date, entries: students.map(student => makeEntry(student, 'present')) };
  const saved = saveRecord(seed, record);
  assert.throws(() => saveRecord(saved, record), /already saved/);
  const removed = setStudent(saved, '8a', list => list.filter(item => item.id !== students[0].id));
  assert.equal(removed.classes[0].students.length, 3);
  assert.deepEqual(recordFor(removed, '8a', date)?.entries[0], {
    id: 'm1', name: 'Aanya Shah', roll: '01', status: 'present',
  });
  const correction = { ...record, entries: record.entries.map(entry => ({ ...entry, status: 'absent' as const })) };
  const edited = saveRecord(removed, correction, record);
  assert.equal(edited.records.length, 1);
  assert.equal(recordFor(edited, '8a', date)?.entries[0].status, 'absent');
  assert.equal(recordFor(edited, '8b', date), undefined);
  assert.throws(() => saveRecord(edited, correction, record), /was updated/);
});
