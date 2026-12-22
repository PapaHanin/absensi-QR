import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  onSnapshot,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { getActiveDb, handleFirestoreError, OperationType } from '../firebase';
import { Student, AttendanceRecord, SystemSettings, Teacher, ScheduledLeave, BehaviorLog } from '../types';
import { CloudSyncPayload } from '../utils/cloudSync';

/**
 * Sanitizes an object by converting undefined values to null or stripping them,
 * preventing Firestore "Unsupported field value: undefined" errors.
 */
export function sanitizeForFirestore<T>(obj: T): T {
  if (!obj) return obj;
  return JSON.parse(
    JSON.stringify(obj, (_, value) => (value === undefined ? null : value))
  );
}

// Collection Names
export const COLLECTIONS = {
  STUDENTS: 'students',
  ATTENDANCE: 'attendance',
  TEACHERS: 'teachers',
  SETTINGS: 'settings',
  CLOUD_SYNC: 'cloud_sync',
  LEAVES: 'leaves',
  BEHAVIOR_LOGS: 'behavior_logs',
};

/**
 * Subscribes to real-time updates for Students
 */
export function subscribeToStudents(
  onUpdate: (students: Student[]) => void,
  onError?: (err: any) => void
) {
  const path = COLLECTIONS.STUDENTS;
  return onSnapshot(
    collection(getActiveDb(), path),
    (snapshot) => {
      const items: Student[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as Student);
      });
      onUpdate(items);
    },
    (error) => {
      console.warn(`Firestore real-time subscription notice (${path}):`, error?.message || error);
      if (onError) onError(error);
    }
  );
}

/**
 * Saves or updates a single student in Firestore
 */
export async function saveStudentToFirestore(student: Student): Promise<void> {
  const path = `${COLLECTIONS.STUDENTS}/${student.id}`;
  try {
    await setDoc(doc(getActiveDb(), COLLECTIONS.STUDENTS, student.id), sanitizeForFirestore(student));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a single student from Firestore
 */
export async function deleteStudentFromFirestore(studentId: string): Promise<void> {
  const path = `${COLLECTIONS.STUDENTS}/${studentId}`;
  try {
    await deleteDoc(doc(getActiveDb(), COLLECTIONS.STUDENTS, studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Bulk deletes multiple students from Firestore in a batch
 */
export async function bulkDeleteStudentsFromFirestore(studentIds: string[]): Promise<void> {
  const path = COLLECTIONS.STUDENTS;
  try {
    const batch = writeBatch(getActiveDb());
    studentIds.forEach((id) => {
      batch.delete(doc(getActiveDb(), COLLECTIONS.STUDENTS, id));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Bulk saves or overwrites students in Firestore in safe chunks (max 450 items per Firestore batch)
 */
export async function syncAllStudentsToFirestore(students: Student[]): Promise<void> {
  const path = COLLECTIONS.STUDENTS;
  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < students.length; i += CHUNK_SIZE) {
      const chunk = students.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(getActiveDb());
      chunk.forEach((std) => {
        const ref = doc(getActiveDb(), COLLECTIONS.STUDENTS, std.id);
        batch.set(ref, sanitizeForFirestore(std));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Replaces all students in Firestore with a clean set, deleting orphaned students from previous schools
 */
export async function replaceFirestoreStudents(students: Student[]): Promise<void> {
  const path = COLLECTIONS.STUDENTS;
  try {
    const existingSnap = await getDocs(collection(getActiveDb(), path));
    const newIdSet = new Set(students.map((s) => s.id));
    const toDelete: string[] = [];

    existingSnap.forEach((docSnap) => {
      if (!newIdSet.has(docSnap.id)) {
        toDelete.push(docSnap.id);
      }
    });

    if (toDelete.length > 0) {
      const CHUNK_SIZE = 400;
      for (let i = 0; i < toDelete.length; i += CHUNK_SIZE) {
        const chunk = toDelete.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(getActiveDb());
        chunk.forEach((id) => {
          batch.delete(doc(getActiveDb(), path, id));
        });
        await batch.commit();
      }
    }

    await syncAllStudentsToFirestore(students);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Bulk saves attendance records in safe chunks (max 400 per batch)
 */
export async function syncAllAttendanceToFirestore(records: AttendanceRecord[]): Promise<void> {
  const path = COLLECTIONS.ATTENDANCE;
  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < records.length; i += CHUNK_SIZE) {
      const chunk = records.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(getActiveDb());
      chunk.forEach((att) => {
        const ref = doc(getActiveDb(), COLLECTIONS.ATTENDANCE, att.id);
        batch.set(ref, sanitizeForFirestore(att));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Bulk saves teachers in a single batch
 */
export async function syncAllTeachersToFirestore(teachers: Teacher[]): Promise<void> {
  const path = COLLECTIONS.TEACHERS;
  try {
    const batch = writeBatch(getActiveDb());
    teachers.forEach((t) => {
      const ref = doc(getActiveDb(), COLLECTIONS.TEACHERS, t.id);
      batch.set(ref, sanitizeForFirestore(t));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Subscribes to real-time updates for Attendance Records
 */
export function subscribeToAttendance(
  onUpdate: (records: AttendanceRecord[]) => void,
  onError?: (err: any) => void
) {
  const path = COLLECTIONS.ATTENDANCE;
  return onSnapshot(
    collection(getActiveDb(), path),
    (snapshot) => {
      const items: AttendanceRecord[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as AttendanceRecord);
      });
      onUpdate(items);
    },
    (error) => {
      console.warn(`Firestore real-time subscription notice (${path}):`, error?.message || error);
      if (onError) onError(error);
    }
  );
}

/**
 * Saves a single attendance record
 */
export async function saveAttendanceToFirestore(record: AttendanceRecord): Promise<void> {
  const path = `${COLLECTIONS.ATTENDANCE}/${record.id}`;
  try {
    await setDoc(doc(getActiveDb(), COLLECTIONS.ATTENDANCE, record.id), sanitizeForFirestore(record));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a single attendance record
 */
export async function deleteAttendanceFromFirestore(recordId: string): Promise<void> {
  const path = `${COLLECTIONS.ATTENDANCE}/${recordId}`;
  try {
    await deleteDoc(doc(getActiveDb(), COLLECTIONS.ATTENDANCE, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribes to real-time updates for Teachers
 */
export function subscribeToTeachers(
  onUpdate: (teachers: Teacher[]) => void,
  onError?: (err: any) => void
) {
  const path = COLLECTIONS.TEACHERS;
  return onSnapshot(
    collection(getActiveDb(), path),
    (snapshot) => {
      const items: Teacher[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as Teacher);
      });
      onUpdate(items);
    },
    (error) => {
      console.warn(`Firestore real-time subscription notice (${path}):`, error?.message || error);
      if (onError) onError(error);
    }
  );
}

/**
 * Saves a teacher to Firestore
 */
export async function saveTeacherToFirestore(teacher: Teacher): Promise<void> {
  const path = `${COLLECTIONS.TEACHERS}/${teacher.id}`;
  try {
    await setDoc(doc(getActiveDb(), COLLECTIONS.TEACHERS, teacher.id), sanitizeForFirestore(teacher));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a teacher from Firestore
 */
export async function deleteTeacherFromFirestore(teacherId: string): Promise<void> {
  const path = `${COLLECTIONS.TEACHERS}/${teacherId}`;
  try {
    await deleteDoc(doc(getActiveDb(), COLLECTIONS.TEACHERS, teacherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribes to System Settings
 */
export function subscribeToSettings(
  onUpdate: (settings: SystemSettings) => void,
  onError?: (err: any) => void
) {
  const path = `${COLLECTIONS.SETTINGS}/school`;
  return onSnapshot(
    doc(getActiveDb(), COLLECTIONS.SETTINGS, 'school'),
    (docSnap) => {
      if (docSnap.exists()) {
        onUpdate(docSnap.data() as SystemSettings);
      }
    },
    (error) => {
      console.warn(`Firestore real-time subscription notice (${path}):`, error?.message || error);
      if (onError) onError(error);
    }
  );
}

/**
 * Saves System Settings to Firestore
 */
export async function saveSettingsToFirestore(settings: SystemSettings): Promise<void> {
  const path = `${COLLECTIONS.SETTINGS}/school`;
  try {
    await setDoc(doc(getActiveDb(), COLLECTIONS.SETTINGS, 'school'), sanitizeForFirestore(settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Cloud Sync Snapshots to Firestore (Safe for Firestore 1MB document limit)
 */
export async function saveCloudSyncToFirestore(payload: CloudSyncPayload): Promise<void> {
  const cleanCode = payload.syncCode.trim().toUpperCase();
  const path = `${COLLECTIONS.CLOUD_SYNC}/${cleanCode}`;
  try {
    // Strip large base64 strings from single snapshot document to stay well under 1MB Firestore limit
    const lightweightStudents = (payload.students || []).map((std) => {
      const c = { ...std };
      if (typeof c.photo === 'string' && c.photo.length > 1500) {
        c.photo = '';
      }
      return c;
    });

    const safePayload: CloudSyncPayload = {
      ...payload,
      students: lightweightStudents,
    };

    await setDoc(doc(getActiveDb(), COLLECTIONS.CLOUD_SYNC, cleanCode), sanitizeForFirestore(safePayload));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Fetches a Cloud Sync Snapshot from Firestore
 */
export async function fetchCloudSyncFromFirestore(syncCode: string): Promise<CloudSyncPayload | null> {
  const cleanCode = syncCode.trim().toUpperCase();
  const path = `${COLLECTIONS.CLOUD_SYNC}/${cleanCode}`;
  try {
    // Direct document fetch first
    const docSnap = await getDoc(doc(getActiveDb(), COLLECTIONS.CLOUD_SYNC, cleanCode));
    if (docSnap.exists()) {
      return docSnap.data() as CloudSyncPayload;
    }

    // Fallback search across collection
    const snapshot = await getDocs(collection(getActiveDb(), COLLECTIONS.CLOUD_SYNC));
    let found: CloudSyncPayload | null = null;
    snapshot.forEach((d) => {
      if (d.id === cleanCode || (d.data() as CloudSyncPayload).syncCode === cleanCode) {
        found = d.data() as CloudSyncPayload;
      }
    });
    return found;
  } catch (error) {
    console.warn('Firestore Operation Notice (fetchCloudSync):', error);
    return null;
  }
}

/**
 * Direct recovery of all school collections directly from Firestore
 */
export async function fetchDatabaseDirectlyFromFirestore(): Promise<{
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  settings?: SystemSettings;
  teachers: Teacher[];
} | null> {
  try {
    const studentsSnap = await getDocs(collection(getActiveDb(), COLLECTIONS.STUDENTS));
    const attendanceSnap = await getDocs(collection(getActiveDb(), COLLECTIONS.ATTENDANCE));
    const teachersSnap = await getDocs(collection(getActiveDb(), COLLECTIONS.TEACHERS));
    const settingsDoc = await getDoc(doc(getActiveDb(), COLLECTIONS.SETTINGS, 'school'));

    const students: Student[] = [];
    studentsSnap.forEach((d) => students.push(d.data() as Student));

    const attendanceRecords: AttendanceRecord[] = [];
    attendanceSnap.forEach((d) => attendanceRecords.push(d.data() as AttendanceRecord));

    const teachers: Teacher[] = [];
    teachersSnap.forEach((d) => teachers.push(d.data() as Teacher));

    const settings = settingsDoc.exists() ? (settingsDoc.data() as SystemSettings) : undefined;

    if (students.length === 0 && attendanceRecords.length === 0) {
      return null;
    }

    return {
      students,
      attendanceRecords,
      settings,
      teachers,
    };
  } catch (err) {
    console.warn('Direct fetch from Firestore failed:', err);
    return null;
  }
}

/**
 * Subscribes to real-time updates for Scheduled Leaves
 */
export function subscribeToLeaves(
  onUpdate: (leaves: ScheduledLeave[]) => void,
  onError?: (err: any) => void
) {
  const path = COLLECTIONS.LEAVES;
  return onSnapshot(
    collection(getActiveDb(), path),
    (snapshot) => {
      const items: ScheduledLeave[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as ScheduledLeave);
      });
      onUpdate(items);
    },
    (error) => {
      console.warn(`Firestore real-time subscription notice (${path}):`, error?.message || error);
      if (onError) onError(error);
    }
  );
}

/**
 * Saves a scheduled leave to Firestore
 */
export async function saveLeaveToFirestore(leave: ScheduledLeave): Promise<void> {
  const path = `${COLLECTIONS.LEAVES}/${leave.id}`;
  try {
    await setDoc(doc(getActiveDb(), COLLECTIONS.LEAVES, leave.id), sanitizeForFirestore(leave));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a scheduled leave from Firestore
 */
export async function deleteLeaveFromFirestore(leaveId: string): Promise<void> {
  const path = `${COLLECTIONS.LEAVES}/${leaveId}`;
  try {
    await deleteDoc(doc(getActiveDb(), COLLECTIONS.LEAVES, leaveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Subscribes to real-time updates for Student Behavior Logs
 */
export function subscribeToBehaviorLogs(
  onUpdate: (logs: BehaviorLog[]) => void,
  onError?: (err: any) => void
) {
  const path = COLLECTIONS.BEHAVIOR_LOGS;
  return onSnapshot(
    collection(getActiveDb(), path),
    (snapshot) => {
      const items: BehaviorLog[] = [];
      snapshot.forEach((docSnap) => {
        items.push(docSnap.data() as BehaviorLog);
      });
      onUpdate(items);
    },
    (error) => {
      console.warn(`Firestore real-time subscription notice (${path}):`, error?.message || error);
      if (onError) onError(error);
    }
  );
}

/**
 * Saves a behavior log to Firestore
 */
export async function saveBehaviorLogToFirestore(log: BehaviorLog): Promise<void> {
  const path = `${COLLECTIONS.BEHAVIOR_LOGS}/${log.id}`;
  try {
    await setDoc(doc(getActiveDb(), COLLECTIONS.BEHAVIOR_LOGS, log.id), sanitizeForFirestore(log));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Deletes a behavior log from Firestore
 */
export async function deleteBehaviorLogFromFirestore(logId: string): Promise<void> {
  const path = `${COLLECTIONS.BEHAVIOR_LOGS}/${logId}`;
  try {
    await deleteDoc(doc(getActiveDb(), COLLECTIONS.BEHAVIOR_LOGS, logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Seeds initial database data if Firestore is currently completely empty
 */
export async function seedInitialFirestoreDataIfEmpty(
  initialStudents: Student[],
  initialTeachers: Teacher[],
  defaultSettings: SystemSettings,
  initialAttendance: AttendanceRecord[]
): Promise<void> {
  try {
    const activeDb = getActiveDb();
    const settingsSnap = await getDoc(doc(activeDb, COLLECTIONS.SETTINGS, 'school'));
    if (!settingsSnap.exists()) {
      console.log('Seeding initial database structure to Firestore...');
      const batch = writeBatch(activeDb);
      initialStudents.forEach((std) => {
        batch.set(doc(activeDb, COLLECTIONS.STUDENTS, std.id), sanitizeForFirestore(std));
      });
      initialTeachers.forEach((tch) => {
        batch.set(doc(activeDb, COLLECTIONS.TEACHERS, tch.id), sanitizeForFirestore(tch));
      });
      batch.set(doc(activeDb, COLLECTIONS.SETTINGS, 'school'), sanitizeForFirestore(defaultSettings));
      initialAttendance.forEach((att) => {
        batch.set(doc(activeDb, COLLECTIONS.ATTENDANCE, att.id), sanitizeForFirestore(att));
      });
      await batch.commit();
      console.log('Initial Firestore database seeded successfully!');
    }
  } catch (error) {
    console.warn('Could not check or seed Firestore (running in offline/local fallback mode):', error);
  }
}

/**
 * Fully synchronizes all current local school datasets to the active Firestore database.
 * Ideal for when a customer switches to their own BYO Firebase database.
 */
export async function syncAllCurrentDataToCustomFirestore(data: {
  students: Student[];
  teachers: Teacher[];
  settings: SystemSettings;
  attendanceRecords: AttendanceRecord[];
  leaves?: ScheduledLeave[];
  behaviorLogs?: BehaviorLog[];
}): Promise<{ success: boolean; error?: string }> {
  try {
    const currentDb = getActiveDb();

    // 1. Settings
    if (data.settings) {
      await setDoc(doc(currentDb, COLLECTIONS.SETTINGS, 'school'), sanitizeForFirestore(data.settings));
    }

    // 2. Teachers
    if (data.teachers && data.teachers.length > 0) {
      const batchT = writeBatch(currentDb);
      data.teachers.forEach((t) => {
        batchT.set(doc(currentDb, COLLECTIONS.TEACHERS, t.id), sanitizeForFirestore(t));
      });
      await batchT.commit();
    }

    // 3. Students (in chunks of 400)
    if (data.students && data.students.length > 0) {
      const CHUNK_SIZE = 400;
      for (let i = 0; i < data.students.length; i += CHUNK_SIZE) {
        const chunk = data.students.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(currentDb);
        chunk.forEach((std) => {
          batch.set(doc(currentDb, COLLECTIONS.STUDENTS, std.id), sanitizeForFirestore(std));
        });
        await batch.commit();
      }
    }

    // 4. Attendance Records (in chunks of 400)
    if (data.attendanceRecords && data.attendanceRecords.length > 0) {
      const CHUNK_SIZE = 400;
      for (let i = 0; i < data.attendanceRecords.length; i += CHUNK_SIZE) {
        const chunk = data.attendanceRecords.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(currentDb);
        chunk.forEach((att) => {
          batch.set(doc(currentDb, COLLECTIONS.ATTENDANCE, att.id), sanitizeForFirestore(att));
        });
        await batch.commit();
      }
    }

    // 5. Leaves
    if (data.leaves && data.leaves.length > 0) {
      const batchL = writeBatch(currentDb);
      data.leaves.forEach((l) => {
        batchL.set(doc(currentDb, COLLECTIONS.LEAVES, l.id), sanitizeForFirestore(l));
      });
      await batchL.commit();
    }

    // 6. Behavior logs
    if (data.behaviorLogs && data.behaviorLogs.length > 0) {
      const batchB = writeBatch(currentDb);
      data.behaviorLogs.forEach((b) => {
        batchB.set(doc(currentDb, COLLECTIONS.BEHAVIOR_LOGS, b.id), sanitizeForFirestore(b));
      });
      await batchB.commit();
    }

    return { success: true };
  } catch (err: any) {
    console.error('Failed to sync all data to custom Firestore:', err);
    return { success: false, error: err?.message || String(err) };
  }
}


