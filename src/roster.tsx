import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { randomUUID } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dateKey, formatDate, recordFor, setStudent, sortedStudents, type Student } from './model';
import type { ClassesRoutes } from './routes';
import { keepPhoto, removePhoto, useData } from './storage';
import { Button, colors, Empty, Icon, Page, StudentPhoto, styles, Title } from './ui';

export function ClassList({ navigation }: NativeStackScreenProps<ClassesRoutes, 'ClassList'>) {
  const { data } = useData();
  const today = dateKey();
  const complete = data.classes.filter(group => recordFor(data, group.id, today)).length;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.page}>
      <Page>
        <Title title="Classes" subtitle={formatDate(today)} />
        <View style={local.summary}>
          <View style={local.summaryIcon}><Icon name="clipboard-outline" color={colors.white} size={26} /></View>
          <View style={{ flex: 1 }}>
            <Text style={local.summaryTitle}>Today’s attendance</Text>
            <Text style={local.summaryText}>{complete} of {data.classes.length} classes recorded</Text>
          </View>
        </View>
        <Text accessibilityRole="header" style={styles.section}>Your classes</Text>
        {data.classes.map(group => {
          const saved = !!recordFor(data, group.id, today);
          return (
            <Pressable key={group.id} accessibilityRole="button"
              onPress={() => navigation.navigate('Roster', { classId: group.id })}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
              <View style={styles.iconTile}><Icon name="people-outline" /></View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.rowTitle}>{group.name}</Text>
                <Text style={styles.detail}>{group.subject} · {group.students.length} {group.students.length === 1 ? 'student' : 'students'}</Text>
              </View>
              {saved && <Text style={local.saved}>Saved</Text>}
              <Icon name="chevron-forward" color={colors.muted} size={16} />
            </Pressable>
          );
        })}
      </Page>
    </SafeAreaView>
  );
}

export function Roster({ navigation, route }: NativeStackScreenProps<ClassesRoutes, 'Roster'>) {
  const { data, commit } = useData();
  const { classId } = route.params;
  const group = data.classes.find(item => item.id === classId);
  const [removing, setRemoving] = useState<Student>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  if (!group) return <Page><Title title="Class unavailable" /></Page>;
  const students = sortedStudents(group.students);
  const savedToday = !!recordFor(data, classId, dateKey());

  async function deleteStudent(student: Student) {
    setSaving(true);
    setError('');
    try {
      await commit(previous => setStudent(previous, classId, list => list.filter(item => item.id !== student.id)));
      removePhoto(student.photo);
      setRemoving(undefined);
    } catch {
      setError('Couldn’t remove this student. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Page>
      <Title title={group.name} subtitle={group.subject} />
      <Button
        label={savedToday ? 'Edit today’s attendance' : 'Take attendance'}
        icon={savedToday ? 'create-outline' : 'checkmark-done-outline'}
        disabled={!savedToday && !students.length}
        onPress={() => {
          const date = dateKey();
          navigation.navigate(recordFor(data, classId, date) ? 'TodayRecord' : 'Attendance', { classId, date });
        }}
      />
      <View style={local.sectionRow}>
        <Text accessibilityRole="header" style={styles.section}>Students ({students.length})</Text>
        <Button label="Add student" tone="quiet" icon="person-add-outline"
          onPress={() => navigation.navigate('AddStudent', { classId })} />
      </View>
      {students.length === 0 ? (
        <Empty icon="people-outline" title="No students yet" detail="Add a student to start taking attendance." />
      ) : students.map(student => (
        <View key={student.id} style={styles.row}>
          <StudentPhoto student={student} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{student.name}</Text>
            <Text style={styles.detail}>Roll {student.roll}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${student.name}`}
            onPress={() => { setError(''); setRemoving(student); }}
            style={({ pressed }) => [local.trash, pressed && { opacity: 0.6 }]}>
            <Icon name="trash-outline" color={colors.red} size={19} />
          </Pressable>
        </View>
      ))}
      <Modal visible={!!removing} transparent animationType="fade"
        onRequestClose={() => { if (!saving) setRemoving(undefined); }}>
        <View style={local.overlay}>
          <View accessibilityViewIsModal style={local.dialog}>
            <Text accessibilityRole="header" style={styles.section}>Remove {removing?.name}?</Text>
            <Text style={styles.detail}>Their saved attendance will stay in History.</Text>
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <View style={styles.buttonRow}>
              <Button style={local.grow} label="Cancel" tone="quiet" disabled={saving} onPress={() => setRemoving(undefined)} />
              <Button style={local.grow} label={saving ? 'Removing…' : 'Remove'} tone="danger" disabled={saving}
                onPress={() => { if (removing) void deleteStudent(removing); }} />
            </View>
          </View>
        </View>
      </Modal>
    </Page>
  );
}

export function AddStudent({ navigation, route }: NativeStackScreenProps<ClassesRoutes, 'AddStudent'>) {
  const { data, commit } = useData();
  const { classId } = route.params;
  const group = data.classes.find(item => item.id === classId);
  const [name, setName] = useState('');
  const [roll, setRoll] = useState('');
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset>();
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  if (!group) return <Page><Title title="Class unavailable" /></Page>;

  async function pick(camera: boolean) {
    if (pending.current) return;
    pending.current = true;
    setPicking(true);
    setError('');
    try {
      if (camera && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Allow camera access in Settings or choose a gallery photo.');
          return;
        }
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.65 };
      const result = await (camera ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
      if (!result.canceled) setAsset(result.assets[0]);
    } catch {
      setError(camera ? 'Couldn’t open the camera. Try the gallery instead.' : 'Couldn’t open the gallery. Try again.');
    } finally {
      pending.current = false;
      setPicking(false);
    }
  }

  async function save() {
    if (pending.current) return;
    pending.current = true;
    const cleanedName = name.trim().replace(/\s+/g, ' ');
    const cleanedRoll = roll.trim();
    let photo: string | undefined;
    setSaving(true);
    setError('');
    try {
      if (!cleanedName || !cleanedRoll) throw new Error('Enter a student name and roll number.');
      if (asset) photo = await keepPhoto(asset);
      const student = { id: randomUUID(), name: cleanedName, roll: cleanedRoll, photo };
      await commit(previous => setStudent(previous, classId, list => {
        if (list.some(item => item.roll.toLowerCase() === cleanedRoll.toLowerCase())) {
          throw new Error('That roll number is already in this class.');
        }
        return [...list, student];
      }));
      navigation.goBack();
    } catch (failure) {
      removePhoto(photo);
      setError(failure instanceof Error ? failure.message : 'Couldn’t save this student. Try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.page}>
      <Page>
        <Title title="New student" subtitle={group.name} />
        <View style={local.field}>
          <Text style={styles.rowTitle}>Student name</Text>
          <TextInput accessibilityLabel="Student name" style={styles.input} value={name} onChangeText={setName}
            editable={!saving} autoCapitalize="words" maxLength={100} placeholder="e.g. Anya Patel" placeholderTextColor={colors.muted} />
        </View>
        <View style={local.field}>
          <Text style={styles.rowTitle}>Roll number</Text>
          <TextInput accessibilityLabel="Roll number" style={styles.input} value={roll} onChangeText={setRoll}
            editable={!saving} autoCapitalize="characters" maxLength={20} placeholder="e.g. 05" placeholderTextColor={colors.muted} />
        </View>
        <View style={local.field}>
          <Text style={styles.rowTitle}>Photo (optional)</Text>
          {asset && <Image source={{ uri: asset.uri }} style={local.preview} accessibilityLabel="Selected student photo" />}
          <View style={styles.buttonRow}>
            <Button style={local.grow} label="Gallery" tone="quiet" icon="images-outline" disabled={picking || saving} onPress={() => void pick(false)} />
            <Button style={local.grow} label="Camera" tone="quiet" icon="camera-outline" disabled={picking || saving} onPress={() => void pick(true)} />
          </View>
          {asset && <Button label="Remove photo" tone="quiet" disabled={picking || saving} onPress={() => setAsset(undefined)} />}
        </View>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Button label={saving ? 'Saving…' : 'Save student'} icon="checkmark" disabled={saving || picking} onPress={() => void save()} />
        <Button label="Cancel" tone="quiet" disabled={saving || picking} onPress={() => navigation.goBack()} />
      </Page>
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  summary: { padding: 16, gap: 13, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.navy, borderRadius: 16 },
  summaryIcon: { width: 46, height: 46, borderRadius: 12, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  summaryTitle: { color: colors.white, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  summaryText: { color: '#D8E6FC', fontSize: 14 },
  saved: { color: colors.green, backgroundColor: colors.greenLight, borderRadius: 7, padding: 6, fontWeight: '700' },
  sectionRow: { gap: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' },
  trash: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 10, backgroundColor: colors.redLight },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#14243B80', padding: 20 },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: colors.white, padding: 20, gap: 13, borderRadius: 18 },
  grow: { flex: 1 },
  field: { gap: 8 },
  preview: { width: 88, height: 88, borderRadius: 13, backgroundColor: colors.pale },
});
