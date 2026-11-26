import { SimuladoGenerationRepository } from '../repositories/simulado-generation.repository';
import { GenerateSimuladoInput } from '../schemas/simulado-generate.schema';

const DEFAULT_QUESTION_COUNT = 8;

export class SimuladoGenerationService {
    constructor(
        private readonly generationRepository = new SimuladoGenerationRepository(),
    ) { }

    async generate(data: GenerateSimuladoInput) {
        const questionCount = data.questionCount ?? DEFAULT_QUESTION_COUNT;
        let questionIds = await this.generationRepository.findRandomQuestionIds(
            data,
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
                );
            usedCrossSubjectFallback = true;
        }

        if (questionIds.length < questionCount && data.concept) {
            questionIds =
                await this.generationRepository.findRandomQuestionIdsAcrossSubjects(
                    undefined,
                    questionCount,
                );
            usedAllConceptsFallback = true;
        }

        if (questionIds.length < questionCount) {
            throw new Error('Questões insuficientes para gerar o simulado');
        }

        const materia = usedCrossSubjectFallback
            ? 'Simulado interdisciplinar'
            : data.subject ?? data.subjects?.join(', ') ?? 'Todas as áreas';
        const conceito = usedAllConceptsFallback ? undefined : data.concept;
        const name = conceito
            ? `${materia} - ${conceito}`
            : `${materia} - ${questionCount} questões`;
        return this.generationRepository.createWithQuestions(
            data.studentId,
            name,
            questionIds,
        );
    }
}

export const simuladoGenerationService = new SimuladoGenerationService();