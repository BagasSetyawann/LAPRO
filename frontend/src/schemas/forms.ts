import { z } from 'zod';

export const activityFormSchema = z
  .object({
    activityCode: z
      .string()
      .trim()
      .min(2, 'Kode kegiatan minimal 2 karakter')
      .max(64, 'Kode kegiatan maksimal 64 karakter'),
    name: z
      .string()
      .trim()
      .min(3, 'Nama kegiatan minimal 3 karakter')
      .max(255, 'Nama kegiatan maksimal 255 karakter'),
    description: z.string().max(2000).optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai wajib dipilih'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal selesai wajib dipilih'),
    status: z.enum(['draft', 'active', 'closed', 'cancelled']),
  })
  .refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
    message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
    path: ['endDate'],
  });

const optionalUsernameSchema = z
  .string()
  .trim()
  .refine(
    (v) => v.length === 0 || /^[a-zA-Z0-9._-]{3,64}$/.test(v),
    'Username hanya boleh huruf, angka, titik, garis bawah, atau hubung (3-64 karakter)',
  )
  .optional();

const optionalPasswordSchema = z
  .string()
  .refine(
    (v) => v.length === 0 || v.length >= 6,
    'Password minimal 6 karakter (kosongkan jika tidak diisi)',
  )
  .optional();

export const userCreateFormSchema = z.object({
  googleEmail: z.string().trim().email('Masukkan alamat email Google yang valid'),
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(255),
  role: z.enum(['field_worker', 'admin_kabupaten']),
  mitraId: z.string().max(64).optional(),
  honorSheetName: z.string().max(255).optional(),
  username: optionalUsernameSchema,
  password: optionalPasswordSchema,
  isActive: z.boolean(),
});

export const userCredentialFormSchema = z.object({
  username: optionalUsernameSchema,
  mitraId: z.string().max(64).optional(),
  honorSheetName: z.string().max(255).optional(),
  password: optionalPasswordSchema,
});

export const honorariumConfigFormSchema = z.object({
  publishedSheetBaseUrl: z
    .string()
    .trim()
    .url('Masukkan URL Google Spreadsheet yang valid')
    .refine(
      (u) => u.startsWith('https://docs.google.com/spreadsheets/'),
      'URL harus dimulai dengan https://docs.google.com/spreadsheets/',
    ),
  monthlyLimit: z.coerce
    .number()
    .int('Batas honor harus berupa angka bulat')
    .min(0, 'Batas honor tidak boleh negatif')
    .max(100000000, 'Batas honor maksimal Rp 100.000.000'),
  activeYear: z.coerce.number().int().min(2020).max(2100),
});

export const reviewFormSchema = z
  .object({
    status: z.enum(['accepted', 'rejected']),
    notes: z.string().max(1000).optional(),
  })
  .refine(
    (data) => {
      if (data.status === 'rejected') {
        return typeof data.notes === 'string' && data.notes.trim().length > 0;
      }
      return true;
    },
    {
      message: 'Catatan alasan penolakan wajib diisi saat menolak dokumentasi',
      path: ['notes'],
    },
  );
