import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, PanResponder, Platform, Pressable, StyleSheet, Text,
  useWindowDimensions, View, type ViewProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  formatDate, makeEntry, recordFor, saveRecord, sortedStudents,
  type AttendanceRecord, type Entry, type Status, type Student,
} from './model';
import type { ClassesRoutes, HistoryRoutes } from './routes';
import { useData } from './storage';
import { Button, colors, Empty, Icon, Page, StudentPhoto, styles, Title } from './ui';

function SwipeCard({ student, mark }: { student: Student; mark: (status: Status) => void }) {
  const { width, height } = useWindowDimensions();
  const x = useRef(new Animated.Value(0)).current;
  const animating = useRef(false);
  const reduceMotion = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const pointer = useRef<{ id: number; x: number } | undefined>(undefined);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { reduceMotion.current = value; });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduceMotion.current = value; });
    return () => {
      subscription.remove();
      x.stopAnimation();
    };
  }, [x]);

  function finish(status: Status) {
    if (animating.current) return;
    animating.current = true;
    setLeaving(true);
    if (reduceMotion.current) {
      mark(status);
      return;
    }
    Animated.timing(x, {
      toValue: (status === 'present' ? 1 : -1) * (width + 80),
      duration: 170,
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => { if (finished) mark(status); });
  }

  function reset() {
    Animated.timing(x, { toValue: 0, duration: reduceMotion.current ? 0 : 140, useNativeDriver: Platform.OS !== 'web' }).start();
  }

  function release(dx: number) {
    if (Math.abs(dx) >= Math.min(width * 0.23, 92)) finish(dx > 0 ? 'present' : 'absent');
    else reset();
  }

  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => !animating.current && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.35,
    onPanResponderGrant: () => x.stopAnimation(),
    onPanResponderMove: (_, { dx }) => x.setValue(dx),
    onPanResponderRelease: (_, { dx }) => release(dx),
    onPanResponderTerminate: reset,
  });

  const webGesture: Pick<ViewProps, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'> = {
    onPointerDown: ({ currentTarget, nativeEvent: event }) => {
      if (animating.current || pointer.current || event.button !== 0) return;
      x.stopAnimation();
      pointer.current = { id: event.pointerId, x: event.clientX };
      (currentTarget as unknown as HTMLElement).setPointerCapture(event.pointerId);
    },
    onPointerMove: ({ nativeEvent: event }) => {
      const active = pointer.current;
      if (active?.id === event.pointerId) x.setValue(event.clientX - active.x);
    },
    onPointerUp: ({ nativeEvent: event }) => {
      const active = pointer.current;
      if (active?.id !== event.pointerId) return;
      pointer.current = undefined;
      release(event.clientX - active.x);
    },
    onPointerCancel: () => {
      pointer.current = undefined;
      reset();
    },
  };

  return (
    <>
      <View style={local.cardStage}>
        <Animated.View
          testID="swipe-card"
          {...(Platform.OS === 'web' ? webGesture : pan.panHandlers)}
          style={[local.card, Platform.OS === 'web' && ({ touchAction: 'pan-y' } as ViewStyle), {
            transform: [
              { translateX: x },
              { rotate: x.interpolate({ inputRange: [-100, 0, 100], outputRange: ['-8deg', '0deg', '8deg'], extrapolate: 'clamp' }) },
            ],
          }]}
        >
          <View style={{ height: Math.max(150, Math.min(height * 0.37, 360)) }}>
            <StudentPhoto student={student} large />
            <Animated.View style={[local.stamp, local.absentStamp, {
              opacity: x.interpolate({ inputRange: [-95, -18, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' }),
            }]} aria-hidden>
              <Text style={local.absentText}>Absent</Text>
            </Animated.View>
            <Animated.View style={[local.stamp, local.presentStamp, {
              opacity: x.interpolate({ inputRange: [0, 18, 95], outputRange: [0, 0, 1], extrapolate: 'clamp' }),
            }]} aria-hidden>
              <Text style={local.presentText}>Present</Text>
            </Animated.View>
          </View>
          <View style={local.cardLabel} accessibilityLiveRegion="polite">
            <Text accessibilityRole="header" style={local.studentName}>{student.name}</Text>
            <Text style={styles.detail}>Roll {student.roll}</Text>
          </View>
        </Animated.View>
      </View>
      <View style={styles.buttonRow}>
        <Button label="Absent" icon="close" tone="danger" style={local.grow} disabled={leaving} onPress={() => finish('absent')} />
        <Button label="Present" icon="checkmark" tone="success" style={local.grow} disabled={leaving} onPress={() => finish('present')} />
      </View>
      <Text style={[styles.detail, { textAlign: 'center' }]}>Swipe left for absent or right for present.</Text>
    </>
  );
}

export function Attendance({ navigation, route }: NativeStackScreenProps<ClassesRoutes, 'Attendance'>) {
  const { data } = useData();
  const { classId, date } = route.params;
  const group = data.classes.find(item => item.id === classId);
  const [students] = useState(() => sortedStudents(group?.students ?? []));
  const [entries, setEntries] = useState<Entry[]>([]);
  const student = students[entries.length];

  if (!group || students.length === 0) {
    return <Page><Empty icon="people-outline" title="No students to mark" detail="Add a student to the class roster first." /></Page>;
  }
  if (!student) {
    return <RecordForm title={group.name} initial={{ classId, date, entries }} editing={false} done={navigation.goBack} />;
  }

  return (
    <Page>
      <Title title={group.name} subtitle={formatDate(date)} />
      <View style={local.progress} accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: students.length, now: entries.length }}>
        <Text style={styles.detail}>Student {entries.length + 1} of {students.length}</Text>
        <View style={local.track}><View style={[local.fill, { width: `${entries.length * 100 / students.length}%` }]} /></View>
      </View>
      <SwipeCard key={student.id} student={student}
        mark={status => setEntries(previous => [...previous, makeEntry(student, status)])} />
    </Page>
  );
}

function RecordForm({ initial, title, editing, done }: {
  initial: AttendanceRecord; title: string; editing: boolean; done: () => void;
}) {
  const { commit } = useData();
  const original = useRef(initial).current;
  const [entries, setEntries] = useState(() => sortedStudents(initial.entries));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const present = entries.filter(entry => entry.status === 'present').length;

  async function save() {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await commit(previous => saveRecord(previous, { ...original, entries }, editing ? original : undefined));
      done();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Couldn’t save attendance. Try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <Page>
      <Title title={title} subtitle={formatDate(initial.date)} />
      <Text accessibilityRole="header" style={styles.section}>{editing ? 'Saved attendance' : 'Review attendance'}</Text>
      <View style={styles.buttonRow}>
        <View style={[local.count, { backgroundColor: colors.greenLight }]}>
          <Text style={local.presentText}>{present} present</Text>
        </View>
        <View style={[local.count, { backgroundColor: colors.redLight }]}>
          <Text style={local.absentText}>{entries.length - present} absent</Text>
        </View>
      </View>
      <Text style={styles.detail}>Tap a status to change it.</Text>
      {entries.map(entry => {
        const isPresent = entry.status === 'present';
        return (
          <View key={entry.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{entry.name}</Text>
              <Text style={styles.detail}>Roll {entry.roll}</Text>
            </View>
            <Pressable accessibilityRole="button"
              accessibilityLabel={`${entry.name}, ${entry.status}. Change to ${isPresent ? 'absent' : 'present'}`}
              disabled={saving}
              onPress={() => setEntries(previous => previous.map(item =>
                item.id === entry.id ? { ...item, status: isPresent ? 'absent' : 'present' } : item,
              ))}
              style={({ pressed }) => [local.status, {
                backgroundColor: isPresent ? colors.greenLight : colors.redLight, opacity: pressed || saving ? 0.6 : 1,
              }]}
            >
              <Icon name={isPresent ? 'checkmark' : 'close'} size={17} color={isPresent ? colors.green : colors.red} />
              <Text style={isPresent ? local.presentText : local.absentText}>{isPresent ? 'Present' : 'Absent'}</Text>
            </Pressable>
          </View>
        );
      })}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <Button label={saving ? 'Saving…' : editing ? 'Save changes' : 'Save attendance'}
        icon="checkmark" disabled={saving} onPress={() => void save()} />
    </Page>
  );
}

export function TodayRecord({ navigation, route }: NativeStackScreenProps<ClassesRoutes, 'TodayRecord'>) {
  return <OpenRecord {...route.params} done={navigation.goBack} />;
}

export function HistoryRecord({ navigation, route }: NativeStackScreenProps<HistoryRoutes, 'HistoryRecord'>) {
  return <OpenRecord {...route.params} done={navigation.goBack} />;
}

function OpenRecord({ classId, date, done }: { classId: string; date: string; done: () => void }) {
  const { data } = useData();
  const record = recordFor(data, classId, date);
  const name = data.classes.find(group => group.id === classId)?.name ?? 'Class attendance';
  if (!record) return <Page><Title title="Record unavailable" /></Page>;
  return <RecordForm initial={record} title={name} editing done={done} />;
}

export function HistoryList({ navigation }: NativeStackScreenProps<HistoryRoutes, 'HistoryList'>) {
  const { data } = useData();
  const records = [...data.records].sort((a, b) => b.date.localeCompare(a.date) || a.classId.localeCompare(b.classId));
  return (
    <SafeAreaView edges={['top', 'right', 'left']} style={styles.page}>
      <Page>
        <Title title="History" subtitle="Open a record to review or correct attendance." />
        {!records.length ? (
          <Empty icon="calendar-outline" title="No attendance yet" detail="Saved attendance will appear here." />
        ) : records.map(({ classId, date, entries }) => {
          const name = data.classes.find(group => group.id === classId)?.name ?? 'Class attendance';
          const present = entries.filter(entry => entry.status === 'present').length;
          return (
            <Pressable key={`${classId}-${date}`} accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              onPress={() => navigation.navigate('HistoryRecord', { classId, date })}>
              <View style={styles.iconTile}><Icon name="calendar-outline" /></View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.rowTitle}>{name}</Text>
                <Text style={styles.detail}>{formatDate(date)}</Text>
                <Text style={styles.detail}>{present} present · {entries.length - present} absent</Text>
              </View>
              <Icon name="chevron-forward" color={colors.muted} size={16} />
            </Pressable>
          );
        })}
      </Page>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  progress: { gap: 7 },
  track: { height: 7, borderRadius: 7, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 7, backgroundColor: colors.blue },
  cardStage: { overflow: 'hidden', borderRadius: 17 },
  card: { backgroundColor: colors.white, borderColor: colors.line, borderWidth: 1, borderRadius: 17, overflow: 'hidden' },
  cardLabel: { paddingHorizontal: 17, paddingVertical: 14, gap: 4 },
  studentName: { color: colors.ink, fontWeight: '800', fontSize: 25, letterSpacing: -0.45 },
  grow: { flex: 1 },
  stamp: { position: 'absolute', top: 14, borderRadius: 8, borderWidth: 2, paddingVertical: 6, paddingHorizontal: 9 },
  absentStamp: { left: 14, backgroundColor: colors.redLight, borderColor: colors.red },
  presentStamp: { right: 14, backgroundColor: colors.greenLight, borderColor: colors.green },
  count: { flex: 1, padding: 13, borderRadius: 10 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 9, borderRadius: 8 },
  presentText: { color: colors.green, fontSize: 14, fontWeight: '700' },
  absentText: { color: colors.red, fontSize: 14, fontWeight: '700' },
});
