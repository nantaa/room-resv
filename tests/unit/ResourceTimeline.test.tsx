import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResourceTimeline } from '../../src/components/ResourceTimeline';
import { INITIAL_BUILDINGS, INITIAL_ROOMS } from '../../src/data/rooms';

describe('ResourceTimeline (Opsi A)', () => {
  it('menampilkan label Ruang Kelas, Ruang Rapat (3), dan nama ruangan baru', () => {
    render(
      <ResourceTimeline
        buildings={INITIAL_BUILDINGS}
        rooms={INITIAL_ROOMS}
        reservations={[]}
        selectedDate="2026-12-14"
        onDateChange={vi.fn()}
        viewMode="DAY"
        onViewModeChange={vi.fn()}
        categoryFilter="ALL"
        onCategoryFilterChange={vi.fn()}
        onSelectEmptySlot={vi.fn()}
        onSelectReservation={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /Ruang Rapat \(3\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ruang Kelas \(3\)/i })).toBeInTheDocument();
    expect(screen.getAllByText('Ruang Rapat LSP/HIPKI').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ruang Rapat Aquarium').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ruang Rapat BSI').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ruang Kelas DNP').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ruang Kelas DIP H-21').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ruang Kelas DIP H-20').length).toBeGreaterThan(0);
  });
});
