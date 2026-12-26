CREATE TABLE "AdminMfa" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "encryptedSecret" TEXT,
  "pendingSecret" TEXT,
  "enabledAt" TIMESTAMP(3),
  "lastUsedStep" BIGINT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdminMfa_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AdminMfa_userId_key" ON "AdminMfa"("userId");
ALTER TABLE "AdminMfa" ADD CONSTRAINT "AdminMfa_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AdminMfaRecoveryCode" (
  "id" TEXT NOT NULL,
  "adminMfaId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminMfaRecoveryCode_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AdminMfaRecoveryCode_codeHash_key" ON "AdminMfaRecoveryCode"("codeHash");
CREATE INDEX "AdminMfaRecoveryCode_adminMfaId_usedAt_idx" ON "AdminMfaRecoveryCode"("adminMfaId", "usedAt");
ALTER TABLE "AdminMfaRecoveryCode" ADD CONSTRAINT "AdminMfaRecoveryCode_adminMfaId_fkey"
  FOREIGN KEY ("adminMfaId") REFERENCES "AdminMfa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
