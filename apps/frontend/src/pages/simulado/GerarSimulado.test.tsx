import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { simuladoService } from '../../services/simulado.service';
import { GerarSimulado } from './GerarSimulado';

vi.mock('../../services/simulado.service', () => ({
  simuladoService: {
    getStudentId: vi.fn(),
    gerar: vi.fn(),
    criarTentativa: vi.fn(),
    listarConceitos: vi.fn(),
  },
}));

describe('GerarSimulado no modo automático', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(simuladoService.getStudentId).mockResolvedValue('student-1');
    vi.mocked(simuladoService.gerar).mockResolvedValue({ id: 'mock-1' });
    vi.mocked(simuladoService.criarTentativa).mockResolvedValue({ id: 'attempt-1' });
  });

  it('gera e inicia até 90 questões na área escolhida', async () => {
    const onIniciar = vi.fn();
    render(
      <GerarSimulado
        userId="user-1"
        automatico
        subjects={['Matemática']}
        onIniciar={onIniciar}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Quantidade de questões/), {
      target: { value: '90' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Gerar e iniciar simulado' }));

    await waitFor(() => {
      expect(simuladoService.gerar).toHaveBeenCalledWith('student-1', {
        questionCount: 90,
        subjects: ['Matemática'],
      });
    });
    expect(simuladoService.criarTentativa).toHaveBeenCalledWith('mock-1');
    expect(onIniciar).toHaveBeenCalledWith('attempt-1');
  });

  it('não envia uma quantidade acima do limite', async () => {
    render(
      <GerarSimulado
        userId="user-1"
        automatico
        onIniciar={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Quantidade de questões/), {
      target: { value: '91' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Gerar e iniciar simulado' }).closest('form')!);

    expect(await screen.findByText('Escolha uma quantidade entre 1 e 90 questões.'))
      .toBeInTheDocument();
    expect(simuladoService.gerar).not.toHaveBeenCalled();
  });

  it('gera um simulado geral sem filtro de área', async () => {
    render(
      <GerarSimulado userId="user-1" automatico onIniciar={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Gerar e iniciar simulado' }));

    await waitFor(() => {
      expect(simuladoService.gerar).toHaveBeenCalledWith('student-1', {
        questionCount: 8,
      });
    });
  });
});
