import { describe, expect, it } from 'vitest';
import { INITIAL_BUILDINGS, INITIAL_ROOMS, CATEGORY_LABELS } from '../../src/data/rooms';

describe('Master Data Ruangan & Gedung', () => {
  it('memiliki tepat 2 gedung: A-45 dan H-20/21', () => {
    expect(INITIAL_BUILDINGS).toHaveLength(2);
    expect(INITIAL_BUILDINGS.map((b) => b.code)).toEqual(['A-45', 'H-20/21']);
  });

  it('memiliki 6 ruangan dengan nama baru yang sesuai spesifikasi', () => {
    expect(INITIAL_ROOMS).toHaveLength(6);
    const names = INITIAL_ROOMS.map((r) => r.name);
    expect(names).toEqual([
      'Ruang Rapat LSP/HIPKI',
      'Ruang Kelas A-45 (Lt. 3)',
      'Ruang Rapat Aquarium',
      'Ruang Rapat BSI',
      'Ruang Kelas H-20/21 A (Lt. 3)',
      'Ruang Kelas H-20/21 B (Lt. 3)',
    ]);
  });

  it('menggunakan label kategori Ruang Kelas untuk CLASSROOM dan Ruang Rapat untuk MEETING', () => {
    expect(CATEGORY_LABELS.CLASSROOM).toBe('Ruang Kelas');
    expect(CATEGORY_LABELS.MEETING).toBe('Ruang Rapat');
  });
});

