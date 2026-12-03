import { prisma } from '../../src/lib/prisma';

// Recompensa "Planner de estudos digital" (CHA-214).
// Usa um id fixo e conhecido para que o frontend possa identificar o planner
// (e decidir entre resgatar ou apenas rebaixar o PDF). Idempotente: se já
// existir, apenas garante os dados principais.
const PLANNER_REWARD_ID = '00000000-0000-4000-8000-000000000214';

const PLANNER_REWARD = {
    id: PLANNER_REWARD_ID,
    name: 'Planner de estudos digital',
    description:
        'Organize suas metas e planeje uma rotina de estudos do seu jeito.',
    cost: 300,
    isAvailable: true,
    stock: null, // ilimitado: download imediato
};

async function main(): Promise<void> {
    const existing = await prisma.reward.findUnique({
        where: { id: PLANNER_REWARD.id },
        select: { id: true },
    });

    if (existing) {
        await prisma.reward.update({
            where: { id: PLANNER_REWARD.id },
            data: {
                name: PLANNER_REWARD.name,
                description: PLANNER_REWARD.description,
                cost: PLANNER_REWARD.cost,
                isAvailable: PLANNER_REWARD.isAvailable,
                stock: PLANNER_REWARD.stock,
            },
        });
        console.log(`Planner reward já existia (${PLANNER_REWARD.id}); dados atualizados.`);
        return;
    }

    await prisma.reward.create({ data: PLANNER_REWARD });
    console.log(`Planner reward criado (${PLANNER_REWARD.id}).`);
}

main()
    .catch((error: unknown) => {
        console.error('Planner reward seeding failed:');
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
