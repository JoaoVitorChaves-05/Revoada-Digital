import {
    SimuladoGenerationRepository,
    type MistakeSource,
    type QuestionFilters,
} from '../repositories/simulado-generation.repository';
import { GenerateSimuladoInput } from '../schemas/simulado-generate.schema';
import { SimuladoError } from '../errors/simulado.error';

const DEFAULT_QUESTION_COUNT = 8;

export class SimuladoGenerationService {
    constructor(
        private readonly generationRepository = new SimuladoGenerationRepository(),
    ) { }

    async generate(data: GenerateSimuladoInput) {
        const questionCount = data.questionCount ?? DEFAULT_QUESTION_COUNT;
        if (data.onlyMistakes) {
            const { questionIds, name } = await this.selectMistakeQuestions(data, questionCount);
            return this.generationRepository.createWithQuestions(
                data.studentId,
                name,
                questionIds,
            );
        }

        let questionIds = await this.generationRepository.findRandomQuestionIds(
            this.buildFilters(data),
            questionCount,
        );
        let usedCrossSubjectFallback = false;
        let usedAllConceptsFallback = false;

        if (
            questionIds.length < questionCount &&
            (data.subject !== undefined || data.subjects !== undefined)
        ) {
            questionIds =
                await this.generationRepository.findRandomQuestionIdsAcrossSubjects(
                    data.concept,
                    questionCount,
                    data.difficulty,
                );
            usedCrossSubjectFallback = true;
        }

        if (questionIds.length < questionCount && data.concept) {
            questionIds =
                await this.generationRepository.findRandomQuestionIdsAcrossSubjects(
                    undefined,
                    questionCount,
                    data.difficulty,
                );
            usedAllConceptsFallback = true;
        }

        if (questionIds.length < questionCount) {
            throw new SimuladoError(
                'INSUFFICIENT_QUESTIONS',
                'Questões insuficientes para gerar o simulado',
            );
        }

        const materia = usedCrossSubjectFallback
            ? 'Simulado interdisciplinar'
            : data.subject ?? data.subjects?.join(', ') ?? 'Todas as áreas';
        const conceito = usedAllConceptsFallback ? undefined : data.concept;
        const name = conceito
            ? `${materia} - ${conceito}`
            : `${materia} - ${questionCount} questões`;
        return this.generationRepository.createWithQuestions(data.studentId, name, questionIds);
    }

    /**
     * Seleção no modo "apenas questões que errei".
     * Regras de negócio:
     * - 0 erradas -> NO_MISTAKES_FOUND.
     * - menos que o tamanho e sem mesclar -> FEW_MISTAKES (UI decide o próximo passo).
     * - menos que o tamanho e com mesclar -> completa com outras questões.
     * - tamanho cheio ou mais -> usa as erradas mais recentes, limitado ao tamanho.
     */
    private async selectMistakeQuestions(data: GenerateSimuladoInput, questionCount: number) {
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

        if (mistakeIds.length < questionCount) {
            if (fillWithOthers) {
                // Completa com outras questões até o tamanho cheio.
                const missing = questionCount - mistakeIds.length;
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
                    'Há poucas questões erradas para a quantidade selecionada',
                    mistakeIds.length,
                );
            }
            // allowFewer=true: mantém só as erradas disponíveis (questionIds = mistakeIds).
        } else {
            // Mais erradas do que cabe: usa as mais recentes até o tamanho.
            questionIds = mistakeIds.slice(0, questionCount);
        }

        return {
            questionIds,
            name: this.buildMistakeName(data.subject ?? data.subjects?.join(', ')),
        };
    }

    private buildFilters(data: GenerateSimuladoInput): QuestionFilters {
        return {
            subject: data.subject,
            subjects: data.subjects,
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
