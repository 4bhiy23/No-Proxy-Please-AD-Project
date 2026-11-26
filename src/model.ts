export type Status = 'present' | 'absent';

export type Student = {
  id: string;
  name: string;
  roll: string;
  photo?: string;
};

export type ClassGroup = {
  id: string;
  name: string;
  subject: string;
  students: Student[];
};

export type Entry = Pick<Student, 'id' | 'name' | 'roll'> & { status: Status };

export type AttendanceRecord = {
  classId: string;
  date: string;
  entries: Entry[];
};

export type AppData = { classes: ClassGroup[]; records: AttendanceRecord[] };

export const seed: AppData = {
  classes: [
    {
      id: '8a',
      name: 'Grade 8A',
      subject: 'Mathematics',
      students: [
        { id: 'm3', name: 'Meera Nair', roll: '03', photo: 'sample:meera' },
        { id: 'm1', name: 'Aanya Shah', roll: '01', photo: 'sample:aanya' },
        { id: 'm2', name: 'Kabir Rao', roll: '02', photo: 'sample:kabir' },
        { id: 'm4', name: 'Vihaan Sen', roll: '04', photo: 'sample:vihaan' },
      ],
    },
    {
      id: '8b',
      name: 'Grade 8B',
      subject: 'Mathematics',
      students: [
        { id: 'n1', name: 'Dev Mehta', roll: '01' },
        { id: 'n2', name: 'Ira Menon', roll: '02' },
        { id: 'n3', name: 'Zoya Ali', roll: '03' },
      ],
    },
    { id: '9a', name: 'Grade 9A', subject: 'Science', students: [] },
  ],
  records: [],
};

export function dateKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function formatDate(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

export function sortedStudents<T extends Pick<Student, 'name' | 'roll'>>(students: readonly T[]) {
  return [...students].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) ||
    a.roll.localeCompare(b.roll, undefined, { numeric: true }),
  );
}

export function setStudent(data: AppData, classId: string, change: (students: Student[]) => Student[]) {
  return {
    ...data,
    classes: data.classes.map(group =>
      group.id === classId ? { ...group, students: change(group.students) } : group,
    ),
  };
}

export function recordFor(data: AppData, classId: string, date: string) {
  return data.records.find(record => record.classId === classId && record.date === date);
}

export function saveRecord(data: AppData, record: AttendanceRecord, original?: AttendanceRecord): AppData {
  const index = data.records.findIndex(item => item.classId === record.classId && item.date === record.date);
  if (original && index === -1) throw new Error('This attendance record is unavailable.');
  if (original && data.records[index] !== original) {
    throw new Error('This record was updated. Go back and reopen it before making changes.');
  }
  if (index !== -1 && !original) throw new Error('Attendance is already saved for this class. Open it in History.');

  const records = [...data.records];
  if (index === -1) records.push(record);
  else records[index] = record;
  return { ...data, records };
}

export function makeEntry({ id, name, roll }: Student, status: Status): Entry {
  return { id, name, roll, status };
}
