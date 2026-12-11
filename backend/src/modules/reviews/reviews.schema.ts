import { z } from 'zod';

export const reviewPhotoSchema = z
  .object({
    status: z.enum(['accepted', 'rejected']),
    notes: z.string().max(1000).optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.status === 'rejected') {
        return typeof data.notes === 'string' && data.notes.trim().length > 0;
      }
      return true;
    },
    {
      message: 'Catatan penolakan (notes) wajib diisi saat menolak dokumentasi',
      path: ['notes'],
    },
  );

export type ReviewPhotoInput = z.infer<typeof reviewPhotoSchema>;
