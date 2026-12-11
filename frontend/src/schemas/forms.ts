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

export const userCreateFormSchema = z.object({
  googleEmail: z.string().trim().email('Masukkan alamat email Google yang valid'),
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(255),
  role: z.enum(['field_worker', 'admin_kabupaten']),
  mitraId: z.string().max(64).optional(),
  isActive: z.boolean(),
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
