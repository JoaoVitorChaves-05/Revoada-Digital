export function calcularTempoDecorridoSegundos(
  startedAt: string,
  submittedAt: string | null,
): number | null {
  if (!submittedAt) return null;

  const inicio = Date.parse(startedAt);
  const fim = Date.parse(submittedAt);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || fim < inicio) {
    return null;
  }

  return Math.floor((fim - inicio) / 1000);
}

export function formatarTempoTotalEstudo(segundos: number): string {
  const totalMinutos = Math.floor(segundos / 60);
  const horas = Math.floor(totalMinutos / 60);
  const minutos = totalMinutos % 60;

  return horas > 0 ? `${horas}h ${minutos}min` : `${totalMinutos} min`;
}

export function formatarTempoSimulado(segundos: number | null): string {
  if (segundos === null || !Number.isFinite(segundos) || segundos < 0) {
    return '--:--';
  }

  const total = Math.floor(segundos);
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundosRestantes = total % 60;
  const formatar = (valor: number) => String(valor).padStart(2, '0');

  return horas > 0
    ? `${formatar(horas)}:${formatar(minutos)}:${formatar(segundosRestantes)}`
    : `${formatar(minutos)}:${formatar(segundosRestantes)}`;
}
