-- Allow a donation record to exist before Mercado Pago creates its payment.
ALTER TABLE "payments" ALTER COLUMN "external_id" DROP NOT NULL;

ALTER TABLE "payments"
ADD COLUMN "preferenceId" TEXT,
ADD COLUMN "donorName" TEXT,
ADD COLUMN "donorEmail" TEXT;

CREATE UNIQUE INDEX "payments_preferenceId_key" ON "payments"("preferenceId");
