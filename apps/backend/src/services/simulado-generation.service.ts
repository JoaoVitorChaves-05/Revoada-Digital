import {
    SimuladoGenerationRepository,
    type MistakeSource,
    type QuestionFilters,
} from '../repositories/simulado-generation.repository';
import { GenerateSimuladoInput } from '../schemas/simulado-generate.schema';
import { SimuladoError } from '../errors/simulado.error';

const QUESTIONS_PER_SIMULADO = 8;

export class SimuladoGenerationService {
    constructor(
        private readonly generationRepository = new SimuladoGenerationRepository(),
    ) { }

    async generate(data: GenerateSimuladoInput) {
        const { questionIds, name } = data.onlyMistakes
            ? await this.selectMistakeQuestions(data)
            : await this.selectThemeQuestions(data);

        return this.generationRepository.createWithQuestions(
            data.studentId,
            name,
            questionIds,
        );
    }

    /**
     * Seleção por tema (subject + concept) ou geral. Mantém o comportamento
     * original: busca aleatória e exige o simulado cheio.
     */
    private async selectThemeQuestions(data: GenerateSimuladoInput) {
        // O modelo atual de busca aleatória exige subject e concept.
        // Simulado "geral" sem tema ainda não é suportado nesta fatia.
        if (!data.subject || !data.concept) {
            throw new SimuladoError(
                'INSUFFICIENT_QUESTIONS',
                'Questões insuficientes para gerar o simulado',
            );
        }

        const questionIds = await this.generationRepository.findRandomQuestionIds(
            this.buildFilters(data),
            QUESTIONS_PER_SIMULADO,
        );

        if (questionIds.length < QUESTIONS_PER_SIMULADO) {
            throw new SimuladoError(
                'INSUFFICIENT_QUESTIONS',
                'Questões insuficientes para gerar o simulado',
            );
        }

        return { questionIds, name: `${data.subject} - ${data.concept}` };
    }

    /**
     * Seleção no modo "apenas questões que errei".
     * Regras de negócio:
     * - 0 erradas -> NO_MISTAKES_FOUND.
     * - menos que o tamanho e sem mesclar -> FEW_MISTAKES (UI decide o próximo passo).
     * - menos que o tamanho e com mesclar -> completa com outras questões.
     * - tamanho cheio ou mais -> usa as erradas mais recentes, limitado ao tamanho.
     */
    private async selectMistakeQuestions(data: GenerateSimuladoInput) {
        const source: MistakeSource = data.onlyMistakes!.source;
        const fillWithOthers = data.onlyMistakes!.fillWithOthers;
        const allowFewer = data.onlyMistakes!.allowFewer;
        const filters = this.buildFilters(data);

        const mistakeIds = await this.generationRepository.findWrongQuestionIds(
            data.studentId,
            source,
            filters,
        );

        if (mistakeIds.length === 0) {
            throw new SimuladoError(
                'NO_MISTAKES_FOUND',
                'Não foram encontradas questões erradas para gerar o simulado',
                0,
            );
        }

        let questionIds = mistakeIds;

        if (mistakeIds.length < QUESTIONS_PER_SIMULADO) {
            if (fillWithOthers) {
                // Completa com outras questões até o tamanho cheio.
                const missing = QUESTIONS_PER_SIMULADO - mistakeIds.length;
                const fillers = await this.generationRepository.findFillerQuestionIds(
                    mistakeIds,
                    missing,
                    filters,
                );
                questionIds = [...mistakeIds, ...fillers];
            } else if (!allowFewer) {
                // Nem completar nem aceitar menos: a UI decide o próximo passo.
                throw new SimuladoError(
                    'FEW_MISTAKES',
                    'Há poucas questões erradas para um simulado completo',
                    mistakeIds.length,
                );
            }
            // allowFewer=true: mantém só as erradas disponíveis (questionIds = mistakeIds).
        } else {
            // Mais erradas do que cabe: usa as mais recentes até o tamanho.
            questionIds = mistakeIds.slice(0, QUESTIONS_PER_SIMULADO);
        }

        return { questionIds, name: this.buildMistakeName(data.subject) };
    }

    private buildFilters(data: GenerateSimuladoInput): QuestionFilters {
        return {
            subject: data.subject,
            concept: data.concept,
            difficulty: data.difficulty,
        };
    }

    private buildMistakeName(subject?: string) {
        return subject
            ? `Revisão de erros - ${subject}`
            : 'Revisão de erros';
    }
}

export const simuladoGenerationService = new SimuladoGenerationService();
