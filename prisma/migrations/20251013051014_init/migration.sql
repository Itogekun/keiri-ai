-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "date" DATETIME NOT NULL,
    "store" TEXT,
    "amount" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "taxType" TEXT,
    "note" TEXT,
    "imageBase64" TEXT,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
