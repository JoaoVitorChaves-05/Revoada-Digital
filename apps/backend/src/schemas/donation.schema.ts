import { z } from 'zod';

export const donationSchema = z.object({
	donorName: z.string().trim().min(2).max(120),
	donorEmail: z.string().trim().email().max(254),
	amount: z.string()
		.trim()
		.regex(/^\d{1,10}(?:\.\d{1,2})?$/)
		.transform(Number)
		.pipe(z.number().positive().max(9999999999.99)),
});

export type DonationInput = z.infer<typeof donationSchema>;
