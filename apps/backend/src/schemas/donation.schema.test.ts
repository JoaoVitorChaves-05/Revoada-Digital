import { describe, expect, it } from 'vitest';
import { donationSchema } from './donation.schema';

describe('donationSchema', () => {
	it('accepts valid donor details and an amount with cents', () => {
		const result = donationSchema.safeParse({
			donorName: '  Ana Teste  ',
			donorEmail: 'ana@example.com',
			amount: '25.50',
		});

		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data).toEqual({
				donorName: 'Ana Teste',
				donorEmail: 'ana@example.com',
				amount: 25.5,
			});
		}
	});

	it.each([
		{ donorName: 'A', donorEmail: 'ana@example.com', amount: '10.00' },
		{ donorName: 'Ana', donorEmail: 'inválido', amount: '10.00' },
		{ donorName: 'Ana', donorEmail: 'ana@example.com', amount: '0' },
		{ donorName: 'Ana', donorEmail: 'ana@example.com', amount: '10.999' },
	])('rejects invalid donation data: %o', (data) => {
		expect(donationSchema.safeParse(data).success).toBe(false);
	});
});
