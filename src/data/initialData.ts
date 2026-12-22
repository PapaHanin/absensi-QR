import { Student, AttendanceRecord, AttendanceStatus, SystemSettings, Teacher } from '../types';
import { MALE_BW_AVATAR, FEMALE_BW_AVATAR } from '../utils/avatars';

export const DEFAULT_SETTINGS: SystemSettings = {
  lateCutoffTime: '07:00',
  schoolName: 'SDN KECIL OGOMOJOLO',
  schoolAddress: 'Desa Ogomojolo, Kec. Palasa, Kab. Parigi Moutong',
  academicYear: '2025/2026',
  headmasterName: 'Drs. H. Mulyadi, M.Pd',
  headmasterNip: '19680512 199403 1 005',
  schoolCity: 'Parigi Moutong',
  defaultCardTemplate: 'seraphic',
};

export const SD_CLASSES = [
  'Kelas 1',
  'Kelas 2',
  'Kelas 3',
  'Kelas 4',
  'Kelas 5',
  'Kelas 6',
];

// Alias for backwards compatibility
export const SMP_CLASSES = SD_CLASSES;

export const DUMMY_TEACHER_IDS = [
  'tch-1',
  'tch-2',
  'tch-3',
  'tch-4',
  'tch-5',
  'tch-6',
  'tch-7',
  'tch-8',
  'tch-wk-1',
  'tch-wk-2',
  'tch-wk-3',
  'tch-wk-4',
  'tch-wk-5',
  'tch-wk-6',
  'tch-mapel-pjok',
  'tch-mapel-pai',
];

export const INITIAL_TEACHERS: Teacher[] = [
  {
    id: 'tch-admin',
    name: 'MOH. FADLI',
    nip: '199903202025211020',
    email: 'Fadli46046@gmail.com',
    subject: 'Administrator Sekolah',
    role: 'admin',
    teacherType: 'admin',
  },
];

export const INITIAL_STUDENTS: Student[] = [];

export const getTodayDateString = (): string => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const generateInitialAttendance = (_todayStr: string): AttendanceRecord[] => {
  return [];
};

