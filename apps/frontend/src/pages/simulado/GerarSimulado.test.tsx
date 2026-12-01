import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GerarSimulado } from './GerarSimulado';
import { simuladoService, SimuladoGeracaoError } from '../../services/simulado.service';

vi.mock('../../services/simulado.service', async () => {
  const actual = await vi.importActual<typeof import('../../services/simulado.service')>(
    '../../services/simulado.service',
  );
  return {
    ...actual,
    simuladoService: {
      getStudentId: vi.fn(),
      listarConceitos: vi.fn(),
      gerar: vi.fn(),
      criarTentativa: vi.fn(),
    },
  };
});

const getStudentId = vi.mocked(simuladoService.getStudentId);
const listarConceitos = vi.mocked(simuladoService.listarConceitos);
const gerar = vi.mocked(simuladoService.gerar);
const criarTentativa = vi.mocked(simuladoService.criarTentativa);

function renderTela(props: Partial<Parameters<typeof GerarSimulado>[0]> = {}) {
  const onIniciar = vi.fn();
  const utils = render(
    <GerarSimulado userId="user-1" onIniciar={onIniciar} {...props} />,
  );
  return { ...utils, onIniciar };
}

describe('GerarSimulado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStudentId.mockResolvedValue('aluno-1');
    listarConceitos.mockResolvedValue([]);
    gerar.mockResolvedValue({ id: 'simulado-1' });
    criarTentativa.mockResolvedValue({ id: 'tentativa-1' });
  });

  it('mostra a seleção de fonte apenas quando "apenas erradas" está marcado', () => {
    renderTela();
    expect(screen.queryByLabelText('Considerar erros de')).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Apenas questões que eu errei/i));
    expect(screen.getByLabelText('Considerar erros de')).toBeInTheDocument();
  });

  it('abre com "apenas erradas" marcado quando iniciarComErradas é true', () => {
    renderTela({ iniciarComErradas: true });
    expect(screen.getByLabelText(/Apenas questões que eu errei/i)).toBeChecked();
    expect(screen.getByLabelText('Considerar erros de')).toBeInTheDocument();
  });

  it('gera um simulado de erradas e navega para a tentativa', async () => {
    const { onIniciar } = renderTela({ iniciarComErradas: true });

    fireEvent.click(screen.getByRole('button', { name: /Começar a Praticar/i }));

    await waitFor(() => expect(onIniciar).toHaveBeenCalledWith('tentativa-1'));
    expect(gerar).toHaveBeenCalledWith(
      'aluno-1',
      expect.objectContaining({
        onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: false },
      }),
    );
  });

  it('exibe aviso quando não há questões erradas (NO_MISTAKES_FOUND)', async () => {
    gerar.mockRejectedValue(new SimuladoGeracaoError('NO_MISTAKES_FOUND', 'sem erradas', 0));
    renderTela({ iniciarComErradas: true });

    fireEvent.click(screen.getByRole('button', { name: /Começar a Praticar/i }));

    expect(await screen.findByText(/Não encontramos questões erradas/i)).toBeInTheDocument();
  });

  it('no caso FEW_MISTAKES, oferece as duas escolhas e reenvia com a decisão', async () => {
    gerar.mockRejectedValueOnce(new SimuladoGeracaoError('FEW_MISTAKES', 'poucas', 3));
    const { onIniciar } = renderTela({ iniciarComErradas: true });

    fireEvent.click(screen.getByRole('button', { name: /Começar a Praticar/i }));

    // Aparece o aviso com a contagem e as duas opções.
    expect(await screen.findByText(/apenas 3 questões erradas/i)).toBeInTheDocument();
    const completar = screen.getByRole('button', { name: /Completar até 8/i });
    expect(screen.getByRole('button', { name: /Fazer só com as 3/i })).toBeInTheDocument();

    // Segundo passo: completar com outras.
    gerar.mockResolvedValueOnce({ id: 'simulado-2' });
    fireEvent.click(completar);

    await waitFor(() => expect(onIniciar).toHaveBeenCalledWith('tentativa-1'));
    expect(gerar).toHaveBeenLastCalledWith(
      'aluno-1',
      expect.objectContaining({
        onlyMistakes: { source: 'ALL', fillWithOthers: true, allowFewer: false },
      }),
    );
  });

  it('botão "Fazer só com as disponíveis" reenvia com allowFewer', async () => {
    gerar.mockRejectedValueOnce(new SimuladoGeracaoError('FEW_MISTAKES', 'poucas', 3));
    const { onIniciar } = renderTela({ iniciarComErradas: true });

    fireEvent.click(screen.getByRole('button', { name: /Começar a Praticar/i }));
    const soDisponiveis = await screen.findByRole('button', { name: /Fazer só com as 3/i });

    gerar.mockResolvedValueOnce({ id: 'simulado-3' });
    fireEvent.click(soDisponiveis);

    await waitFor(() => expect(onIniciar).toHaveBeenCalled());
    expect(gerar).toHaveBeenLastCalledWith(
      'aluno-1',
      expect.objectContaining({
        onlyMistakes: { source: 'ALL', fillWithOthers: false, allowFewer: true },
      }),
    );
  });
});

describe('GerarSimulado no modo automático', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getStudentId.mockResolvedValue('student-1');
    gerar.mockResolvedValue({ id: 'mock-1' });
    criarTentativa.mockResolvedValue({ id: 'attempt-1' });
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
      expect(gerar).toHaveBeenCalledWith('student-1', {
        questionCount: 90,
        subjects: ['Matemática'],
      });
    });
    expect(criarTentativa).toHaveBeenCalledWith('mock-1');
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
    expect(gerar).not.toHaveBeenCalled();
  });

  it('gera um simulado geral sem filtro de área', async () => {
    render(
      <GerarSimulado userId="user-1" automatico onIniciar={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Gerar e iniciar simulado' }));

    await waitFor(() => {
      expect(gerar).toHaveBeenCalledWith('student-1', {
        questionCount: 8,
      });
    });
  });
});
