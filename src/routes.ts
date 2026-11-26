export type ClassesRoutes = {
  ClassList: undefined;
  Roster: { classId: string };
  AddStudent: { classId: string };
  Attendance: { classId: string; date: string };
  TodayRecord: { classId: string; date: string };
};

export type HistoryRoutes = {
  HistoryList: undefined;
  HistoryRecord: { classId: string; date: string };
};
