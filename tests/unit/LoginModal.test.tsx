import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LoginModal } from '../../src/components/LoginModal';

describe('LoginModal', () => {
  it('tidak menampilkan pengguna bawaan ketika daftar pengguna kosong dan mendukung peran DNP, BSI, Lainnya, serta PIN Superadmin', () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<LoginModal existingUsers={[]} onLogin={onSubmit} />);

    // Tidak ada nama bawaan di input
    const nameInput = screen.getByPlaceholderText(/ketik nama lengkap/i) as HTMLInputElement;
    expect(nameInput.value).toBe('');

    // Peran DNP dan BSI tersedia
    expect(screen.getByRole('button', { name: 'DNP' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'BSI' })).toBeInTheDocument();

    // Pilih Lainnya -> muncul input peran kustom
    fireEvent.click(screen.getByRole('button', { name: /lainnya/i }));
    const customRoleInput = screen.getByPlaceholderText(/tulis peran anda sendiri/i);
    expect(customRoleInput).toBeInTheDocument();

    // Pilih Superadmin -> muncul input PIN IT
    fireEvent.click(screen.getByRole('button', { name: 'Superadmin' }));
    expect(screen.getByPlaceholderText(/pin superadmin/i)).toBeInTheDocument();
  });
});

