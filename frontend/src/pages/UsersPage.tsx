import { useState } from 'react';
import { KeyRound, RefreshCw, UserPlus, X } from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import {
  useCreateUser,
  useSyncHonorariumUsers,
  useUpdateUser,
  useUsers,
} from '../api/hooks';
import { AdminLayout } from '../components/AdminLayout';
import { userCreateFormSchema, userCredentialFormSchema } from '../schemas/forms';
import { ManagedUser, UserRole } from '../types/api';

export function UsersPage() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const { data: users, isLoading } = useUsers({
    search: search || undefined,
    role: roleFilter || undefined,
  });

  const createMutation = useCreateUser();
  const updateMutation = useUpdateUser();
  const syncSheetMutation = useSyncHonorariumUsers();
  const [syncNotice, setSyncNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSyncFromSheet = async () => {
    setSyncNotice(null);
    try {
      const res = await syncSheetMutation.mutateAsync({});
      setSyncNotice({
        type: 'ok',
        text: `Sinkronisasi ${res.month}: ${res.createdCount} petugas baru, ${res.linkedCount} ditautkan, ${res.activitiesCreated} kegiatan baru, ${res.assignmentsCreated} penugasan baru.`,
      });
    } catch (err) {
      setSyncNotice({ type: 'err', text: extractErrorMessage(err) });
    }
  };

  const [showAdd, setShowAdd] = useState(false);
  const [formState, setFormState] = useState({
    googleEmail: '',
    name: '',
    role: 'field_worker' as UserRole,
    mitraId: '',
    honorSheetName: '',
    username: '',
    password: '',
    isActive: true,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const [credTarget, setCredTarget] = useState<ManagedUser | null>(null);
  const [credForm, setCredForm] = useState({
    username: '',
    mitraId: '',
    honorSheetName: '',
    password: '',
  });
  const [credError, setCredError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = userCreateFormSchema.safeParse(formState);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Periksa kembali data pengguna');
      return;
    }

    try {
      await createMutation.mutateAsync({
        ...parsed.data,
        mitraId: parsed.data.mitraId?.trim() || undefined,
        honorSheetName: parsed.data.honorSheetName?.trim() || undefined,
        username: parsed.data.username?.trim() || undefined,
        password: parsed.data.password?.trim() || undefined,
      });
      setShowAdd(false);
      setFormState({
        googleEmail: '',
        name: '',
        role: 'field_worker',
        mitraId: '',
        honorSheetName: '',
        username: '',
        password: '',
        isActive: true,
      });
    } catch (err) {
      setFormError(extractErrorMessage(err));
    }
  };

  const openCredentialModal = (u: ManagedUser) => {
    setCredTarget(u);
    setCredForm({
      username: u.username || '',
      mitraId: u.mitraId || '',
      honorSheetName: u.honorSheetName || '',
      password: '',
    });
    setCredError(null);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credTarget) return;
    setCredError(null);

    const parsed = userCredentialFormSchema.safeParse(credForm);
    if (!parsed.success) {
      setCredError(parsed.error.issues[0]?.message || 'Periksa kembali username atau password');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: credTarget.id,
        payload: {
          username: parsed.data.username?.trim() || null,
          mitraId: parsed.data.mitraId?.trim() || null,
          honorSheetName: parsed.data.honorSheetName?.trim() || null,
          ...(parsed.data.password && parsed.data.password.trim().length > 0
            ? { password: parsed.data.password.trim() }
            : {}),
        },
      });
      setCredTarget(null);
    } catch (err) {
      setCredError(extractErrorMessage(err));
    }
  };

  const toggleActive = async (u: ManagedUser) => {
    await updateMutation.mutateAsync({
      id: u.id,
      payload: { isActive: !u.isActive },
    });
  };

  return (
    <AdminLayout
      title="Manajemen Petugas & Akun"
      subtitle="Sumber utama petugas (Nama & Email) berasal dari Google Spreadsheet; daftar manual bersifat opsional."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncFromSheet}
            disabled={syncSheetMutation.isPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0066a1] hover:bg-[#005282] text-white text-xs font-medium"
          >
            <RefreshCw className={`w-4 h-4 ${syncSheetMutation.isPending ? 'animate-spin' : ''}`} />
            <span>
              {syncSheetMutation.isPending
                ? 'Menyinkronkan...'
                : 'Sinkronkan dari Google Sheet'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-[#141a17] text-xs font-medium"
          >
            <UserPlus className="w-4 h-4" /> Daftarkan Manual (Opsional)
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {syncNotice && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs ${
              syncNotice.type === 'ok'
                ? 'border-[#22c55e]/40 bg-[#dcfce7] text-[#14532d]'
                : 'border-[#ef4444]/40 bg-[#fee2e2] text-[#7f1d1d]'
            }`}
          >
            {syncNotice.text}
          </div>
        )}
        <div className="bg-white border border-[#d4dad6] rounded-xl p-4 flex flex-wrap gap-3">
          <input
            type="search"
            placeholder="Cari nama, username, email Google, atau ID Mitra..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[220px] rounded-lg border border-[#d4dad6] px-3 py-2 text-xs"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
            className="rounded-lg border border-[#d4dad6] px-3 py-2 text-xs bg-white"
          >
            <option value="">Semua Peran</option>
            <option value="field_worker">Petugas Lapangan</option>
            <option value="admin_kabupaten">Admin Kabupaten</option>
          </select>
        </div>

        <div className="bg-white border border-[#d4dad6] rounded-xl overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-xs text-[#424a45]">Memuat daftar akun...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f7f5] border-b border-[#d4dad6] text-[#424a45]">
                    <th className="py-3 px-4 font-medium">Nama Lengkap</th>
                    <th className="py-3 px-4 font-medium">Username</th>
                    <th className="py-3 px-4 font-medium">Email Google</th>
                    <th className="py-3 px-4 font-medium">ID Mitra</th>
                    <th className="py-3 px-4 font-medium">Peran</th>
                    <th className="py-3 px-4 font-medium">Login Mobile</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4dad6]">
                  {users?.map((u) => (
                    <tr key={u.id} className="hover:bg-[#f6f7f5]/60">
                      <td className="py-3 px-4">
                        <div className="font-medium">{u.name}</div>
                        {u.honorSheetName && (
                          <div className="text-[10px] text-[#424a45]">
                            Sheet Honor: {u.honorSheetName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-[#0066a1]">
                        {u.username || '-'}
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-[#424a45]">{u.googleEmail}</td>
                      <td className="py-3 px-4 font-mono-tabular">{u.mitraId || '-'}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-[#eceee9] text-[11px] font-medium">
                          {u.role === 'admin_kabupaten' ? 'Admin Kabupaten' : 'Petugas Lapangan'}
                        </span>
                      </td>
                      <td className="py-3 px-4 space-y-0.5">
                        <div className={`text-[11px] ${u.hasPassword ? 'text-[#15803d]' : 'text-[#424a45]'}`}>
                          Password: {u.hasPassword ? 'Aktif' : 'Belum'}
                        </div>
                        <div className={`text-[10px] ${u.googleSubBound ? 'text-[#15803d]' : 'text-[#424a45]'}`}>
                          Google: {u.googleSubBound ? 'Tertaut' : 'Belum'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            u.isActive
                              ? 'bg-[#dcfce7] text-[#14532d] border-[#22c55e]/40'
                              : 'bg-[#fee2e2] text-[#7f1d1d] border-[#ef4444]/40'
                          }`}
                        >
                          {u.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCredentialModal(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
                        >
                          <KeyRound className="w-3 h-3 text-[#0066a1]" /> Atur Login
                        </button>
                        <button
                          type="button"
                          disabled={updateMutation.isPending}
                          onClick={() => toggleActive(u)}
                          className="px-2.5 py-1 rounded border border-[#d4dad6] bg-white hover:bg-[#eceee9] text-xs font-medium"
                        >
                          {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-[#141a17]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d4dad6] rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#d4dad6] flex items-center justify-between">
              <h2 className="text-sm font-semibold">Pra-Registrasi Akun Pengguna</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded hover:bg-[#eceee9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Alamat Email Google</label>
                <input
                  type="email"
                  value={formState.googleEmail}
                  onChange={(e) => setFormState({ ...formState, googleEmail: e.target.value })}
                  placeholder="mitra.7208@gmail.com"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Nama di Spreadsheet Honor (Opsional)
                </label>
                <input
                  type="text"
                  value={formState.honorSheetName}
                  onChange={(e) => setFormState({ ...formState, honorSheetName: e.target.value })}
                  placeholder="Isi jika ejaan nama di sheet honor berbeda"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Username Mobile (Opsional)</label>
                  <input
                    type="text"
                    value={formState.username}
                    onChange={(e) => setFormState({ ...formState, username: e.target.value })}
                    placeholder="mitra3"
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Password Mobile (Opsional)</label>
                  <input
                    type="password"
                    value={formState.password}
                    onChange={(e) => setFormState({ ...formState, password: e.target.value })}
                    placeholder="Min. 6 karakter"
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">ID Mitra (Opsional)</label>
                  <input
                    type="text"
                    value={formState.mitraId}
                    onChange={(e) => setFormState({ ...formState, mitraId: e.target.value })}
                    placeholder="7208-M003"
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Peran Sistem</label>
                  <select
                    value={formState.role}
                    onChange={(e) => setFormState({ ...formState, role: e.target.value as UserRole })}
                    className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 bg-white"
                  >
                    <option value="field_worker">Petugas Lapangan</option>
                    <option value="admin_kabupaten">Admin Kabupaten</option>
                  </select>
                </div>
              </div>
              {formError && <p className="text-[#b91c1c] font-medium">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg border border-[#d4dad6] bg-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#0066a1] text-white font-medium"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {credTarget && (
        <div className="fixed inset-0 z-50 bg-[#141a17]/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#d4dad6] rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#d4dad6] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Atur Username &amp; Password Mobile</h2>
                <p className="text-[11px] text-[#424a45]">{credTarget.name} ({credTarget.googleEmail})</p>
              </div>
              <button
                type="button"
                onClick={() => setCredTarget(null)}
                className="p-1.5 rounded hover:bg-[#eceee9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCredentials} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Username</label>
                <input
                  type="text"
                  value={credForm.username}
                  onChange={(e) => setCredForm({ ...credForm, username: e.target.value })}
                  placeholder="mis. mitra1 atau andi7208"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">ID Mitra</label>
                <input
                  type="text"
                  value={credForm.mitraId}
                  onChange={(e) => setCredForm({ ...credForm, mitraId: e.target.value })}
                  placeholder="7208-M001"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Nama di Spreadsheet Honor (Opsional)
                </label>
                <input
                  type="text"
                  value={credForm.honorSheetName}
                  onChange={(e) => setCredForm({ ...credForm, honorSheetName: e.target.value })}
                  placeholder="Samakan dengan kolom NAMA di Google Sheet"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Password Baru {credTarget.hasPassword ? '(kosongkan jika tidak mengubah)' : ''}
                </label>
                <input
                  type="password"
                  value={credForm.password}
                  onChange={(e) => setCredForm({ ...credForm, password: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-lg border border-[#d4dad6] px-3 py-2"
                />
              </div>
              {credError && <p className="text-[#b91c1c] font-medium">{credError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCredTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#d4dad6] bg-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#0066a1] text-white font-medium"
                >
                  Simpan Kredensial
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
