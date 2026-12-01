export type SimuladoErrorCode =
    // Não há questões suficientes para montar um simulado por tema/geral.
    | 'INSUFFICIENT_QUESTIONS'
    // Modo "apenas erradas": o aluno não tem nenhuma questão errada/branca na janela pedida.
    | 'NO_MISTAKES_FOUND'
    // Modo "apenas erradas": há poucas (< tamanho) e fillWithOthers=false.
    // O frontend usa este código para oferecer "fazer só com as disponíveis" ou "mesclar".
    | 'FEW_MISTAKES';

export class SimuladoError extends Error {
    constructor(
        readonly code: SimuladoErrorCode,
        message: string,
        // Em FEW_MISTAKES, informa quantas questões erradas existem, para a UI.
        readonly availableCount?: number,
    ) {
        super(message);
        this.name = 'SimuladoError';
    }
}
