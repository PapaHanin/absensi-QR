import React, { useState } from 'react';
import { Teacher } from '../types';
import { verifyTeacherPin, validatePinFormat } from '../utils/pinAuth';

interface LoginModalProps {
  teachers: Teacher[];
  currentTeacher: Teacher | null;
  schoolName?: string;
  isCheckingCloudAuth?: boolean;
  onLogin: (teacher: Teacher) => void;
  onSetupAdminPin?: (adminTeacher: Teacher, newPin: string, newAdminEmail?: string) => Promise<void>;
  onClose?: () => void;
  canClose?: boolean;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  teachers,
  schoolName = 'Sistem Absensi Siswa',
  isCheckingCloudAuth = false,
  onLogin,
  onSetupAdminPin,
  onClose,
  canClose = false,
}) => {
  const adminTeacher = teachers.find((t) => t.role === 'admin' || t.teacherType === 'admin') || teachers[0];
  const hasAnyAdminPin = teachers.some((t) => (t.role === 'admin' || t.teacherType === 'admin') && Boolean(t.pinHash));
  const isFirstRunSetup = !hasAnyAdminPin && Boolean(onSetupAdminPin) && Boolean(adminTeacher);

  const [emailInput, setEmailInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);

  // First-run Admin PIN Setup state
  const [setupEmail, setSetupEmail] = useState(adminTeacher?.email || '');
  const [setupPin, setSetupPin] = useState('');
  const [setupConfirmPin, setSetupConfirmPin] = useState('');
  const [showSetupPin, setShowSetupPin] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = emailInput.trim().toLowerCase();
    const cleanPin = pinInput.trim();

    if (!cleanEmail) {
      setErrorMsg('Masukkan alamat email yang terdaftar.');
      return;
    }
    if (!cleanPin) {
      setErrorMsg('Masukkan PIN / Password login Anda.');
      return;
    }

    const found = teachers.find((t) => t.email.toLowerCase() === cleanEmail);
    if (!found) {
      setErrorMsg(`Email "${cleanEmail}" tidak terdaftar. Pastikan email benar atau hubungi Administrator.`);
      return;
    }

    if (!found.pinHash) {
      setErrorMsg(
        'Akun ini belum memiliki PIN login. Silakan minta Administrator menetapkan PIN pada menu Kelola Akun Guru.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const isValid = await verifyTeacherPin(cleanPin, found);
      if (!isValid) {
        setErrorMsg('PIN / Password yang Anda masukkan salah. Silakan coba lagi.');
        return;
      }
      onLogin(found);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!adminTeacher || !onSetupAdminPin) return;

    const cleanEmail = setupEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Masukkan alamat email Administrator yang valid.');
      return;
    }

    const pinError = validatePinFormat(setupPin);
    if (pinError) {
      setErrorMsg(pinError);
      return;
    }

    if (setupPin.trim() !== setupConfirmPin.trim()) {
      setErrorMsg('Konfirmasi PIN / Password tidak sama.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSetupAdminPin(adminTeacher, setupPin.trim(), cleanEmail);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan PIN Administrator.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-[#2a0408] via-[#4a070e] to-slate-950 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative animate-scale-up my-8 transition-colors">
        {canClose && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 cursor-pointer rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Tutup"
          >
            <i className="fa-solid fa-xmark text-lg"></i>
          </button>
        )}

        <div className="text-center space-y-2 mb-6">
          <div
            className={`w-14 h-14 rounded-2xl text-white flex items-center justify-center mx-auto text-2xl font-bold shadow-md ring-4 ${
              isFirstRunSetup
                ? 'bg-amber-600 shadow-amber-600/20 ring-amber-50 dark:ring-amber-950/60'
                : 'bg-[#6b0f1a] shadow-rose-900/30 ring-rose-50 dark:ring-rose-950/60'
            }`}
          >
            <i className={`fa-solid ${isFirstRunSetup ? 'fa-shield-halved' : 'fa-lock'}`}></i>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
            <i className="fa-solid fa-school text-[#8b1522] dark:text-rose-400"></i>
            <span className="truncate max-w-[230px]">{schoolName}</span>
          </div>

          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {!hasAnyAdminPin && isCheckingCloudAuth
              ? 'Memeriksa Keamanan Akun...'
              : isFirstRunSetup
              ? 'Aktivasi Keamanan Admin'
              : 'Login Aplikasi Absensi'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
            {!hasAnyAdminPin && isCheckingCloudAuth
              ? 'Menghubungkan ke database sekolah untuk memverifikasi status PIN Administrator.'
              : isFirstRunSetup
              ? 'Tetapkan PIN / Password Administrator pertama kali agar data sekolah terlindungi dan tidak bisa dibuka tanpa izin.'
              : 'Masukkan Email terdaftar dan PIN / Password yang diberikan oleh Administrator sekolah.'}
          </p>
        </div>

        {!hasAnyAdminPin && isCheckingCloudAuth ? (
          <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-10 h-10 rounded-full border-3 border-slate-200 dark:border-slate-700 border-t-[#6b0f1a] dark:border-t-rose-400 animate-spin" />
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Mohon tunggu sebentar...
            </p>
          </div>
        ) : isFirstRunSetup ? (
          <form onSubmit={handleSetupSubmit} className="space-y-4">
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <i className="fa-solid fa-circle-info text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"></i>
              <span>
                Pengaturan ini hanya muncul <strong>satu kali</strong> saat awal. Setelah PIN Admin dibuat, semua pengguna wajib login dengan Email &amp; PIN.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Email Administrator <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={setupEmail}
                  onChange={(e) => {
                    setSetupEmail(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="email.admin@sekolah.sch.id"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-amber-500 transition-colors"
                />
                <i className="fa-solid fa-envelope absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Buat PIN / Password Admin (Min. 4 Karakter) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showSetupPin ? 'text' : 'password'}
                  required
                  autoFocus
                  value={setupPin}
                  onChange={(e) => {
                    setSetupPin(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Contoh: 482910 atau SandiAdmin2026"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-amber-500 transition-colors"
                />
                <i className="fa-solid fa-key absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                <button
                  type="button"
                  onClick={() => setShowSetupPin(!showSetupPin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  tabIndex={-1}
                >
                  <i className={`fa-solid ${showSetupPin ? 'fa-eye-slash' : 'fa-eye'} text-xs`}></i>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ulangi PIN / Password Admin <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showSetupPin ? 'text' : 'password'}
                  required
                  value={setupConfirmPin}
                  onChange={(e) => {
                    setSetupConfirmPin(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Ketik ulang PIN / Password yang sama"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-amber-500 transition-colors"
                />
                <i className="fa-solid fa-check-double absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 rounded-xl p-2.5 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-start gap-2">
                <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0 text-rose-500"></i>
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md shadow-amber-600/20 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <i className={`fa-solid ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-shield-check'}`}></i>
              <span>{isSubmitting ? 'Menyimpan...' : 'Aktifkan Kunci PIN & Masuk Admin'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Email Guru / Admin <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  placeholder="nama@sekolah.sch.id"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-rose-500 transition-colors"
                />
                <i className="fa-solid fa-envelope absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                PIN / Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Masukkan PIN / Password Anda"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-800 dark:text-slate-100 font-semibold tracking-wider focus:outline-none focus:border-rose-500 transition-colors"
                />
                <i className="fa-solid fa-key absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  tabIndex={-1}
                  title={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                >
                  <i className={`fa-solid ${showPin ? 'fa-eye-slash' : 'fa-eye'} text-xs`}></i>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/80 rounded-xl p-2.5 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-start gap-2">
                <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0 text-rose-500"></i>
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 bg-[#6b0f1a] hover:bg-[#841422] disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md shadow-rose-900/20 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <i className={`fa-solid ${isSubmitting ? 'fa-spinner fa-spin' : 'fa-right-to-bracket'}`}></i>
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk ke Aplikasi'}</span>
            </button>
          </form>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center space-y-1">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5 font-medium">
            <i className="fa-solid fa-shield-halved text-emerald-500 text-xs"></i>
            <span>Dilindungi PIN per akun guru &amp; Administrator.</span>
          </p>
          {!isFirstRunSetup && (
            <p className="text-[10px] text-slate-400 dark:text-slate-500">
              Lupa PIN? Hubungi Administrator sekolah Anda untuk mereset PIN.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
