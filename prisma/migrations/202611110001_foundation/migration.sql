-- Bootstrap the dedicated schema and roles with prisma/bootstrap.sql before deploying.
BEGIN;
DO $$ BEGIN IF current_user <> 'dofida_migrator' THEN RAISE EXCEPTION 'Use the dedicated Dofida migration login'; END IF; END $$;
-- CreateSchema

-- CreateTable
CREATE TABLE "dofida"."Profile" (
    "id" UUID NOT NULL,
    "authUserId" UUID,
    "displayName" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "timeZone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "staffRole" TEXT,
    "disabledAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Organization" (
    "id" UUID NOT NULL,
    "legalName" TEXT NOT NULL,
    "billingCountry" CHAR(2) NOT NULL,
    "taxId" TEXT,
    "defaultCurrency" CHAR(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Membership" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Invitation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "emailHash" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."StaffAssignment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "capability" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "StaffAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Brand" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "guidelinesAssetId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Project" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "managerId" UUID,
    "state" TEXT NOT NULL DEFAULT 'DRAFT',
    "acceptedQuoteId" UUID,
    "revisionAllowance" INTEGER NOT NULL DEFAULT 0,
    "revisionUsed" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMPTZ(6),
    "brandId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."ProjectMember" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "capability" TEXT NOT NULL,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."BriefVersion" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "body" JSONB NOT NULL,
    "provenance" TEXT NOT NULL,
    "authorId" UUID NOT NULL,
    "submittedAt" TIMESTAMPTZ(6),
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "BriefVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."QuoteVersion" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "depositMinor" BIGINT NOT NULL,
    "taxMinor" BIGINT NOT NULL,
    "terms" JSONB NOT NULL,
    "termsHash" CHAR(64) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(6),
    "acceptedById" UUID,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "QuoteVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."QuoteLine" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(18,4) NOT NULL,
    "unitMinor" BIGINT NOT NULL,
    "taxMinor" BIGINT NOT NULL,
    "totalMinor" BIGINT NOT NULL,
    "quoteId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "QuoteLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Milestone" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "dueAt" TIMESTAMPTZ(6),
    "state" TEXT NOT NULL,
    "clientVisible" BOOLEAN NOT NULL DEFAULT true,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Milestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Task" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "assigneeId" UUID,
    "dueAt" TIMESTAMPTZ(6),
    "state" TEXT NOT NULL,
    "clientVisible" BOOLEAN NOT NULL DEFAULT false,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Deliverable" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "requiredForRelease" BOOLEAN NOT NULL DEFAULT true,
    "currentVersionId" UUID,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Deliverable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Asset" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "objectKey" TEXT NOT NULL,
    "bucket" TEXT NOT NULL,
    "sha256" CHAR(64),
    "bytes" BIGINT NOT NULL,
    "mime" TEXT NOT NULL,
    "scanState" TEXT NOT NULL DEFAULT 'PENDING',
    "purpose" TEXT NOT NULL,
    "uploadedById" UUID NOT NULL,
    "recoveryCopiedAt" TIMESTAMPTZ(6),
    "deletedAt" TIMESTAMPTZ(6),
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."UploadIntent" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "maxBytes" BIGINT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "completedAt" TIMESTAMPTZ(6),
    "assetId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "UploadIntent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."AssetVersion" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "manifestHash" CHAR(64) NOT NULL,
    "publishedAt" TIMESTAMPTZ(6),
    "deliverableId" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AssetVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."ReviewComment" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "anchor" JSONB NOT NULL,
    "visibility" TEXT NOT NULL,
    "resolvedAt" TIMESTAMPTZ(6),
    "editedAt" TIMESTAMPTZ(6),
    "versionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ReviewComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."RevisionRound" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "request" JSONB NOT NULL,
    "status" TEXT NOT NULL,
    "classification" TEXT NOT NULL,
    "clientMutationId" UUID NOT NULL,
    "quoteChangeId" UUID,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "RevisionRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Approval" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "approverId" UUID NOT NULL,
    "termsHash" CHAR(64) NOT NULL,
    "clientMutationId" UUID NOT NULL,
    "approvedAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    "evidence" JSONB NOT NULL,
    "deliverableId" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Approval_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."DeliveryRelease" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "manifestHash" CHAR(64) NOT NULL,
    "manifest" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PACKAGING',
    "holdReason" TEXT,
    "readyAt" TIMESTAMPTZ(6),
    "releasedAt" TIMESTAMPTZ(6),
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "DeliveryRelease_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."ReleaseItem" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "releaseId" UUID NOT NULL,
    "assetVersionId" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ReleaseItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Invoice" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "dueMinor" BIGINT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'DRAFT',
    "number" TEXT,
    "billingSnapshot" JSONB NOT NULL,
    "dueAt" TIMESTAMPTZ(6),
    "issuedAt" TIMESTAMPTZ(6),
    "projectId" UUID NOT NULL,
    "quoteId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."ReleaseInvoice" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "requiredMinor" BIGINT NOT NULL,
    "releaseId" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ReleaseInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."PaymentAttempt" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "providerOrderId" TEXT,
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'CREATED',
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "lastCheckedAt" TIMESTAMPTZ(6),
    "invoiceId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PaymentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."PaymentReceipt" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "providerPaymentId" TEXT NOT NULL,
    "grossMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "state" TEXT NOT NULL,
    "verifiedAt" TIMESTAMPTZ(6) NOT NULL,
    "settlementFacts" JSONB,
    "attemptId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PaymentReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."PaymentAllocation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "receiptId" UUID NOT NULL,
    "invoiceId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PaymentAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."AllocationReversal" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "adjustmentKey" TEXT NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "effectiveAt" TIMESTAMPTZ(6) NOT NULL,
    "allocationId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AllocationReversal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Refund" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "providerRef" TEXT,
    "state" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "requestedById" UUID NOT NULL,
    "approvedById" UUID,
    "idempotencyKey" TEXT NOT NULL,
    "receiptId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Dispute" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "providerRef" TEXT NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "state" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "responseDueAt" TIMESTAMPTZ(6),
    "receiptId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Dispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."LedgerEntry" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "account" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "invoiceId" UUID,
    "receiptId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."DownloadGrant" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "redeemedAt" TIMESTAMPTZ(6),
    "clientMutationId" UUID NOT NULL,
    "releaseId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "DownloadGrant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."TransferSession" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    "startedAt" TIMESTAMPTZ(6),
    "completedAt" TIMESTAMPTZ(6),
    "grantId" UUID NOT NULL,
    "releaseId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "TransferSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Message" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "visibility" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "clientMutationId" UUID NOT NULL,
    "attachments" JSONB NOT NULL,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Notification" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "readAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."NotificationAttempt" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "providerRef" TEXT,
    "state" TEXT NOT NULL,
    "attempt" INTEGER NOT NULL,
    "errorCode" TEXT,
    "notificationId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "NotificationAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."PlanVersion" (
    "id" UUID NOT NULL,
    "planKey" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "priceMinor" BIGINT NOT NULL,
    "interval" TEXT NOT NULL,
    "entitlements" JSONB NOT NULL,
    "publishedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PlanVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."Subscription" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "planVersionId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "providerSubscriptionId" TEXT,
    "status" TEXT NOT NULL,
    "periodStart" TIMESTAMPTZ(6),
    "periodEnd" TIMESTAMPTZ(6),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."SubscriptionCycle" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "invoiceId" UUID,
    "startsAt" TIMESTAMPTZ(6) NOT NULL,
    "endsAt" TIMESTAMPTZ(6) NOT NULL,
    "credits" INTEGER NOT NULL,
    "state" TEXT NOT NULL,
    "subscriptionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SubscriptionCycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."EntitlementEntry" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "units" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "subscriptionCycleId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "EntitlementEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."AIRequest" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "consentAt" TIMESTAMPTZ(6) NOT NULL,
    "state" TEXT NOT NULL,
    "costMicros" BIGINT NOT NULL DEFAULT 0,
    "redactedInput" JSONB NOT NULL,
    "output" JSONB,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AIRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."PreviewJob" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "resultManifest" JSONB,
    "failureCode" TEXT,
    "assetId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "PreviewJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."AuditEvent" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "actorId" UUID,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "reason" TEXT,
    "traceId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."OutboxEvent" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "eventType" TEXT NOT NULL,
    "payloadVersion" INTEGER NOT NULL,
    "payload" JSONB NOT NULL,
    "publishedAt" TIMESTAMPTZ(6),
    "leaseUntil" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "OutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."WebhookInbox" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "bodyHash" CHAR(64) NOT NULL,
    "encryptedPayload" BYTEA NOT NULL,
    "processedAt" TIMESTAMPTZ(6),
    "failureCode" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "WebhookInbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."ConsumerEffect" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "consumer" TEXT NOT NULL,
    "eventId" UUID NOT NULL,
    "effectKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ConsumerEffect_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dofida"."WebSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sessionTokenHash" TEXT NOT NULL,
    "encryptedRefreshToken" BYTEA NOT NULL,
    "encryptedAccessToken" BYTEA NOT NULL,
    "aal" TEXT NOT NULL,
    "csrfTokenHash" TEXT NOT NULL,
    "idleExpiresAt" TIMESTAMPTZ(6) NOT NULL,
    "absoluteExpiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    "refreshLeaseUntil" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "WebSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Profile_authUserId_key" ON "dofida"."Profile"("authUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_organizationId_id_key" ON "dofida"."Membership"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_organizationId_userId_key" ON "dofida"."Membership"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "dofida"."Invitation"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_organizationId_id_key" ON "dofida"."Invitation"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "StaffAssignment_organizationId_id_key" ON "dofida"."StaffAssignment"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "StaffAssignment_organizationId_userId_capability_key" ON "dofida"."StaffAssignment"("organizationId", "userId", "capability");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_organizationId_id_key" ON "dofida"."Brand"("organizationId", "id");

-- CreateIndex
CREATE INDEX "Project_organizationId_state_updatedAt_idx" ON "dofida"."Project"("organizationId", "state", "updatedAt");

-- CreateIndex
CREATE INDEX "Project_organizationId_brandId_idx" ON "dofida"."Project"("organizationId", "brandId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_organizationId_id_key" ON "dofida"."Project"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Project_organizationId_reference_key" ON "dofida"."Project"("organizationId", "reference");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMember_organizationId_id_key" ON "dofida"."ProjectMember"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMember_organizationId_projectId_userId_capability_key" ON "dofida"."ProjectMember"("organizationId", "projectId", "userId", "capability");

-- CreateIndex
CREATE UNIQUE INDEX "BriefVersion_organizationId_id_key" ON "dofida"."BriefVersion"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "BriefVersion_organizationId_projectId_revision_key" ON "dofida"."BriefVersion"("organizationId", "projectId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteVersion_organizationId_id_key" ON "dofida"."QuoteVersion"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteVersion_organizationId_projectId_revision_key" ON "dofida"."QuoteVersion"("organizationId", "projectId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteVersion_organizationId_projectId_id_key" ON "dofida"."QuoteVersion"("organizationId", "projectId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteVersion_organizationId_projectId_id_currency_key" ON "dofida"."QuoteVersion"("organizationId", "projectId", "id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteLine_organizationId_id_key" ON "dofida"."QuoteLine"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Milestone_organizationId_id_key" ON "dofida"."Milestone"("organizationId", "id");

-- CreateIndex
CREATE INDEX "Task_organizationId_projectId_state_idx" ON "dofida"."Task"("organizationId", "projectId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "Task_organizationId_id_key" ON "dofida"."Task"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Deliverable_organizationId_id_key" ON "dofida"."Deliverable"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Deliverable_organizationId_id_projectId_key" ON "dofida"."Deliverable"("organizationId", "id", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_objectKey_key" ON "dofida"."Asset"("objectKey");

-- CreateIndex
CREATE INDEX "Asset_organizationId_projectId_scanState_idx" ON "dofida"."Asset"("organizationId", "projectId", "scanState");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_organizationId_id_key" ON "dofida"."Asset"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Asset_organizationId_id_projectId_key" ON "dofida"."Asset"("organizationId", "id", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "UploadIntent_organizationId_id_key" ON "dofida"."UploadIntent"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVersion_organizationId_id_key" ON "dofida"."AssetVersion"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVersion_organizationId_deliverableId_versionNumber_key" ON "dofida"."AssetVersion"("organizationId", "deliverableId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVersion_organizationId_deliverableId_id_key" ON "dofida"."AssetVersion"("organizationId", "deliverableId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVersion_organizationId_id_assetId_key" ON "dofida"."AssetVersion"("organizationId", "id", "assetId");

-- CreateIndex
CREATE UNIQUE INDEX "AssetVersion_organizationId_id_assetId_projectId_key" ON "dofida"."AssetVersion"("organizationId", "id", "assetId", "projectId");

-- CreateIndex
CREATE INDEX "ReviewComment_organizationId_versionId_createdAt_idx" ON "dofida"."ReviewComment"("organizationId", "versionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReviewComment_organizationId_id_key" ON "dofida"."ReviewComment"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "RevisionRound_organizationId_id_key" ON "dofida"."RevisionRound"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "RevisionRound_organizationId_projectId_number_key" ON "dofida"."RevisionRound"("organizationId", "projectId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "RevisionRound_organizationId_projectId_clientMutationId_key" ON "dofida"."RevisionRound"("organizationId", "projectId", "clientMutationId");

-- CreateIndex
CREATE UNIQUE INDEX "Approval_organizationId_id_key" ON "dofida"."Approval"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Approval_organizationId_approverId_clientMutationId_key" ON "dofida"."Approval"("organizationId", "approverId", "clientMutationId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryRelease_organizationId_id_key" ON "dofida"."DeliveryRelease"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryRelease_organizationId_projectId_manifestHash_key" ON "dofida"."DeliveryRelease"("organizationId", "projectId", "manifestHash");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryRelease_organizationId_id_projectId_key" ON "dofida"."DeliveryRelease"("organizationId", "id", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ReleaseItem_organizationId_id_key" ON "dofida"."ReleaseItem"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ReleaseItem_organizationId_releaseId_assetVersionId_key" ON "dofida"."ReleaseItem"("organizationId", "releaseId", "assetVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_number_key" ON "dofida"."Invoice"("number");

-- CreateIndex
CREATE INDEX "Invoice_organizationId_state_dueAt_idx" ON "dofida"."Invoice"("organizationId", "state", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_organizationId_id_key" ON "dofida"."Invoice"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_organizationId_id_currency_key" ON "dofida"."Invoice"("organizationId", "id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_organizationId_id_projectId_key" ON "dofida"."Invoice"("organizationId", "id", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ReleaseInvoice_organizationId_id_key" ON "dofida"."ReleaseInvoice"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ReleaseInvoice_organizationId_releaseId_invoiceId_key" ON "dofida"."ReleaseInvoice"("organizationId", "releaseId", "invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_organizationId_id_key" ON "dofida"."PaymentAttempt"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_provider_providerOrderId_key" ON "dofida"."PaymentAttempt"("provider", "providerOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_organizationId_invoiceId_idempotencyKey_key" ON "dofida"."PaymentAttempt"("organizationId", "invoiceId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAttempt_organizationId_id_currency_provider_key" ON "dofida"."PaymentAttempt"("organizationId", "id", "currency", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentReceipt_organizationId_id_key" ON "dofida"."PaymentReceipt"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentReceipt_provider_providerPaymentId_key" ON "dofida"."PaymentReceipt"("provider", "providerPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentReceipt_organizationId_id_currency_key" ON "dofida"."PaymentReceipt"("organizationId", "id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAllocation_organizationId_id_key" ON "dofida"."PaymentAllocation"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentAllocation_organizationId_receiptId_invoiceId_key" ON "dofida"."PaymentAllocation"("organizationId", "receiptId", "invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "AllocationReversal_organizationId_id_key" ON "dofida"."AllocationReversal"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AllocationReversal_organizationId_provider_adjustmentKey_al_key" ON "dofida"."AllocationReversal"("organizationId", "provider", "adjustmentKey", "allocationId");

-- CreateIndex
CREATE UNIQUE INDEX "Refund_organizationId_id_key" ON "dofida"."Refund"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Refund_organizationId_receiptId_idempotencyKey_key" ON "dofida"."Refund"("organizationId", "receiptId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "Dispute_providerRef_key" ON "dofida"."Dispute"("providerRef");

-- CreateIndex
CREATE UNIQUE INDEX "Dispute_organizationId_id_key" ON "dofida"."Dispute"("organizationId", "id");

-- CreateIndex
CREATE INDEX "LedgerEntry_organizationId_batchId_idx" ON "dofida"."LedgerEntry"("organizationId", "batchId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerEntry_organizationId_id_key" ON "dofida"."LedgerEntry"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "DownloadGrant_tokenHash_key" ON "dofida"."DownloadGrant"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "DownloadGrant_organizationId_id_key" ON "dofida"."DownloadGrant"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "DownloadGrant_organizationId_userId_clientMutationId_key" ON "dofida"."DownloadGrant"("organizationId", "userId", "clientMutationId");

-- CreateIndex
CREATE UNIQUE INDEX "DownloadGrant_organizationId_id_releaseId_userId_key" ON "dofida"."DownloadGrant"("organizationId", "id", "releaseId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "TransferSession_organizationId_id_key" ON "dofida"."TransferSession"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "TransferSession_organizationId_grantId_key" ON "dofida"."TransferSession"("organizationId", "grantId");

-- CreateIndex
CREATE INDEX "Message_organizationId_projectId_createdAt_idx" ON "dofida"."Message"("organizationId", "projectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Message_organizationId_id_key" ON "dofida"."Message"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Message_organizationId_senderId_clientMutationId_key" ON "dofida"."Message"("organizationId", "senderId", "clientMutationId");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_organizationId_id_key" ON "dofida"."Notification"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_organizationId_userId_eventId_channel_key" ON "dofida"."Notification"("organizationId", "userId", "eventId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationAttempt_organizationId_id_key" ON "dofida"."NotificationAttempt"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationAttempt_organizationId_notificationId_attempt_key" ON "dofida"."NotificationAttempt"("organizationId", "notificationId", "attempt");

-- CreateIndex
CREATE UNIQUE INDEX "PlanVersion_planKey_revision_key" ON "dofida"."PlanVersion"("planKey", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_organizationId_id_key" ON "dofida"."Subscription"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_provider_providerSubscriptionId_key" ON "dofida"."Subscription"("provider", "providerSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionCycle_organizationId_id_key" ON "dofida"."SubscriptionCycle"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionCycle_organizationId_subscriptionId_startsAt_key" ON "dofida"."SubscriptionCycle"("organizationId", "subscriptionId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "EntitlementEntry_organizationId_id_key" ON "dofida"."EntitlementEntry"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "EntitlementEntry_organizationId_sourceKey_key" ON "dofida"."EntitlementEntry"("organizationId", "sourceKey");

-- CreateIndex
CREATE UNIQUE INDEX "AIRequest_organizationId_id_key" ON "dofida"."AIRequest"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "PreviewJob_organizationId_id_key" ON "dofida"."PreviewJob"("organizationId", "id");

-- CreateIndex
CREATE INDEX "AuditEvent_organizationId_createdAt_idx" ON "dofida"."AuditEvent"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuditEvent_organizationId_id_key" ON "dofida"."AuditEvent"("organizationId", "id");

-- CreateIndex
CREATE INDEX "OutboxEvent_organizationId_publishedAt_createdAt_idx" ON "dofida"."OutboxEvent"("organizationId", "publishedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OutboxEvent_organizationId_id_key" ON "dofida"."OutboxEvent"("organizationId", "id");

-- CreateIndex
CREATE INDEX "WebhookInbox_processedAt_createdAt_idx" ON "dofida"."WebhookInbox"("processedAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookInbox_provider_eventKey_key" ON "dofida"."WebhookInbox"("provider", "eventKey");

-- CreateIndex
CREATE UNIQUE INDEX "ConsumerEffect_organizationId_id_key" ON "dofida"."ConsumerEffect"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ConsumerEffect_organizationId_consumer_eventId_effectKey_key" ON "dofida"."ConsumerEffect"("organizationId", "consumer", "eventId", "effectKey");

-- CreateIndex
CREATE UNIQUE INDEX "WebSession_sessionTokenHash_key" ON "dofida"."WebSession"("sessionTokenHash");

-- AddForeignKey
ALTER TABLE "dofida"."Membership" ADD CONSTRAINT "Membership_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Invitation" ADD CONSTRAINT "Invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."StaffAssignment" ADD CONSTRAINT "StaffAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."StaffAssignment" ADD CONSTRAINT "StaffAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Brand" ADD CONSTRAINT "Brand_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Brand" ADD CONSTRAINT "Brand_organizationId_guidelinesAssetId_fkey" FOREIGN KEY ("organizationId", "guidelinesAssetId") REFERENCES "dofida"."Asset"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Project" ADD CONSTRAINT "Project_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Project" ADD CONSTRAINT "Project_organizationId_brandId_fkey" FOREIGN KEY ("organizationId", "brandId") REFERENCES "dofida"."Brand"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Project" ADD CONSTRAINT "Project_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Project" ADD CONSTRAINT "Project_organizationId_id_acceptedQuoteId_fkey" FOREIGN KEY ("organizationId", "id", "acceptedQuoteId") REFERENCES "dofida"."QuoteVersion"("organizationId", "projectId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ProjectMember" ADD CONSTRAINT "ProjectMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ProjectMember" ADD CONSTRAINT "ProjectMember_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ProjectMember" ADD CONSTRAINT "ProjectMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."BriefVersion" ADD CONSTRAINT "BriefVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."BriefVersion" ADD CONSTRAINT "BriefVersion_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."BriefVersion" ADD CONSTRAINT "BriefVersion_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."QuoteVersion" ADD CONSTRAINT "QuoteVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."QuoteVersion" ADD CONSTRAINT "QuoteVersion_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."QuoteVersion" ADD CONSTRAINT "QuoteVersion_acceptedById_fkey" FOREIGN KEY ("acceptedById") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."QuoteLine" ADD CONSTRAINT "QuoteLine_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."QuoteLine" ADD CONSTRAINT "QuoteLine_organizationId_quoteId_fkey" FOREIGN KEY ("organizationId", "quoteId") REFERENCES "dofida"."QuoteVersion"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Milestone" ADD CONSTRAINT "Milestone_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Milestone" ADD CONSTRAINT "Milestone_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Task" ADD CONSTRAINT "Task_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Task" ADD CONSTRAINT "Task_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Task" ADD CONSTRAINT "Task_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Deliverable" ADD CONSTRAINT "Deliverable_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Deliverable" ADD CONSTRAINT "Deliverable_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Deliverable" ADD CONSTRAINT "Deliverable_organizationId_id_currentVersionId_fkey" FOREIGN KEY ("organizationId", "id", "currentVersionId") REFERENCES "dofida"."AssetVersion"("organizationId", "deliverableId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Asset" ADD CONSTRAINT "Asset_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Asset" ADD CONSTRAINT "Asset_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Asset" ADD CONSTRAINT "Asset_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."UploadIntent" ADD CONSTRAINT "UploadIntent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."UploadIntent" ADD CONSTRAINT "UploadIntent_organizationId_assetId_fkey" FOREIGN KEY ("organizationId", "assetId") REFERENCES "dofida"."Asset"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."UploadIntent" ADD CONSTRAINT "UploadIntent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AssetVersion" ADD CONSTRAINT "AssetVersion_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AssetVersion" ADD CONSTRAINT "AssetVersion_organizationId_deliverableId_projectId_fkey" FOREIGN KEY ("organizationId", "deliverableId", "projectId") REFERENCES "dofida"."Deliverable"("organizationId", "id", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AssetVersion" ADD CONSTRAINT "AssetVersion_organizationId_assetId_projectId_fkey" FOREIGN KEY ("organizationId", "assetId", "projectId") REFERENCES "dofida"."Asset"("organizationId", "id", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReviewComment" ADD CONSTRAINT "ReviewComment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReviewComment" ADD CONSTRAINT "ReviewComment_organizationId_versionId_fkey" FOREIGN KEY ("organizationId", "versionId") REFERENCES "dofida"."AssetVersion"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReviewComment" ADD CONSTRAINT "ReviewComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."RevisionRound" ADD CONSTRAINT "RevisionRound_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."RevisionRound" ADD CONSTRAINT "RevisionRound_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."RevisionRound" ADD CONSTRAINT "RevisionRound_organizationId_projectId_quoteChangeId_fkey" FOREIGN KEY ("organizationId", "projectId", "quoteChangeId") REFERENCES "dofida"."QuoteVersion"("organizationId", "projectId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Approval" ADD CONSTRAINT "Approval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Approval" ADD CONSTRAINT "Approval_organizationId_deliverableId_fkey" FOREIGN KEY ("organizationId", "deliverableId") REFERENCES "dofida"."Deliverable"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Approval" ADD CONSTRAINT "Approval_organizationId_deliverableId_versionId_fkey" FOREIGN KEY ("organizationId", "deliverableId", "versionId") REFERENCES "dofida"."AssetVersion"("organizationId", "deliverableId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Approval" ADD CONSTRAINT "Approval_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."DeliveryRelease" ADD CONSTRAINT "DeliveryRelease_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."DeliveryRelease" ADD CONSTRAINT "DeliveryRelease_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseItem" ADD CONSTRAINT "ReleaseItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseItem" ADD CONSTRAINT "ReleaseItem_organizationId_releaseId_projectId_fkey" FOREIGN KEY ("organizationId", "releaseId", "projectId") REFERENCES "dofida"."DeliveryRelease"("organizationId", "id", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseItem" ADD CONSTRAINT "ReleaseItem_organizationId_assetVersionId_assetId_projectI_fkey" FOREIGN KEY ("organizationId", "assetVersionId", "assetId", "projectId") REFERENCES "dofida"."AssetVersion"("organizationId", "id", "assetId", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseItem" ADD CONSTRAINT "ReleaseItem_organizationId_assetId_projectId_fkey" FOREIGN KEY ("organizationId", "assetId", "projectId") REFERENCES "dofida"."Asset"("organizationId", "id", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Invoice" ADD CONSTRAINT "Invoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Invoice" ADD CONSTRAINT "Invoice_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Invoice" ADD CONSTRAINT "Invoice_organizationId_projectId_quoteId_currency_fkey" FOREIGN KEY ("organizationId", "projectId", "quoteId", "currency") REFERENCES "dofida"."QuoteVersion"("organizationId", "projectId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseInvoice" ADD CONSTRAINT "ReleaseInvoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseInvoice" ADD CONSTRAINT "ReleaseInvoice_organizationId_releaseId_projectId_fkey" FOREIGN KEY ("organizationId", "releaseId", "projectId") REFERENCES "dofida"."DeliveryRelease"("organizationId", "id", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ReleaseInvoice" ADD CONSTRAINT "ReleaseInvoice_organizationId_invoiceId_projectId_fkey" FOREIGN KEY ("organizationId", "invoiceId", "projectId") REFERENCES "dofida"."Invoice"("organizationId", "id", "projectId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentAttempt" ADD CONSTRAINT "PaymentAttempt_organizationId_invoiceId_currency_fkey" FOREIGN KEY ("organizationId", "invoiceId", "currency") REFERENCES "dofida"."Invoice"("organizationId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentReceipt" ADD CONSTRAINT "PaymentReceipt_organizationId_attemptId_currency_provider_fkey" FOREIGN KEY ("organizationId", "attemptId", "currency", "provider") REFERENCES "dofida"."PaymentAttempt"("organizationId", "id", "currency", "provider") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_organizationId_receiptId_currency_fkey" FOREIGN KEY ("organizationId", "receiptId", "currency") REFERENCES "dofida"."PaymentReceipt"("organizationId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PaymentAllocation" ADD CONSTRAINT "PaymentAllocation_organizationId_invoiceId_currency_fkey" FOREIGN KEY ("organizationId", "invoiceId", "currency") REFERENCES "dofida"."Invoice"("organizationId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AllocationReversal" ADD CONSTRAINT "AllocationReversal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AllocationReversal" ADD CONSTRAINT "AllocationReversal_organizationId_allocationId_fkey" FOREIGN KEY ("organizationId", "allocationId") REFERENCES "dofida"."PaymentAllocation"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Refund" ADD CONSTRAINT "Refund_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Refund" ADD CONSTRAINT "Refund_organizationId_receiptId_fkey" FOREIGN KEY ("organizationId", "receiptId") REFERENCES "dofida"."PaymentReceipt"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Refund" ADD CONSTRAINT "Refund_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Refund" ADD CONSTRAINT "Refund_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Dispute" ADD CONSTRAINT "Dispute_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Dispute" ADD CONSTRAINT "Dispute_organizationId_receiptId_fkey" FOREIGN KEY ("organizationId", "receiptId") REFERENCES "dofida"."PaymentReceipt"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."LedgerEntry" ADD CONSTRAINT "LedgerEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."LedgerEntry" ADD CONSTRAINT "LedgerEntry_organizationId_invoiceId_currency_fkey" FOREIGN KEY ("organizationId", "invoiceId", "currency") REFERENCES "dofida"."Invoice"("organizationId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."LedgerEntry" ADD CONSTRAINT "LedgerEntry_organizationId_receiptId_currency_fkey" FOREIGN KEY ("organizationId", "receiptId", "currency") REFERENCES "dofida"."PaymentReceipt"("organizationId", "id", "currency") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."DownloadGrant" ADD CONSTRAINT "DownloadGrant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."DownloadGrant" ADD CONSTRAINT "DownloadGrant_organizationId_releaseId_fkey" FOREIGN KEY ("organizationId", "releaseId") REFERENCES "dofida"."DeliveryRelease"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."DownloadGrant" ADD CONSTRAINT "DownloadGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."TransferSession" ADD CONSTRAINT "TransferSession_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."TransferSession" ADD CONSTRAINT "TransferSession_organizationId_grantId_releaseId_userId_fkey" FOREIGN KEY ("organizationId", "grantId", "releaseId", "userId") REFERENCES "dofida"."DownloadGrant"("organizationId", "id", "releaseId", "userId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."TransferSession" ADD CONSTRAINT "TransferSession_organizationId_releaseId_fkey" FOREIGN KEY ("organizationId", "releaseId") REFERENCES "dofida"."DeliveryRelease"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."TransferSession" ADD CONSTRAINT "TransferSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Message" ADD CONSTRAINT "Message_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Message" ADD CONSTRAINT "Message_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Notification" ADD CONSTRAINT "Notification_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Notification" ADD CONSTRAINT "Notification_organizationId_eventId_fkey" FOREIGN KEY ("organizationId", "eventId") REFERENCES "dofida"."OutboxEvent"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."NotificationAttempt" ADD CONSTRAINT "NotificationAttempt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."NotificationAttempt" ADD CONSTRAINT "NotificationAttempt_organizationId_notificationId_fkey" FOREIGN KEY ("organizationId", "notificationId") REFERENCES "dofida"."Notification"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Subscription" ADD CONSTRAINT "Subscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."Subscription" ADD CONSTRAINT "Subscription_planVersionId_fkey" FOREIGN KEY ("planVersionId") REFERENCES "dofida"."PlanVersion"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."SubscriptionCycle" ADD CONSTRAINT "SubscriptionCycle_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."SubscriptionCycle" ADD CONSTRAINT "SubscriptionCycle_organizationId_subscriptionId_fkey" FOREIGN KEY ("organizationId", "subscriptionId") REFERENCES "dofida"."Subscription"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."SubscriptionCycle" ADD CONSTRAINT "SubscriptionCycle_organizationId_invoiceId_fkey" FOREIGN KEY ("organizationId", "invoiceId") REFERENCES "dofida"."Invoice"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."EntitlementEntry" ADD CONSTRAINT "EntitlementEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."EntitlementEntry" ADD CONSTRAINT "EntitlementEntry_organizationId_subscriptionCycleId_fkey" FOREIGN KEY ("organizationId", "subscriptionCycleId") REFERENCES "dofida"."SubscriptionCycle"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AIRequest" ADD CONSTRAINT "AIRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AIRequest" ADD CONSTRAINT "AIRequest_organizationId_projectId_fkey" FOREIGN KEY ("organizationId", "projectId") REFERENCES "dofida"."Project"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PreviewJob" ADD CONSTRAINT "PreviewJob_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."PreviewJob" ADD CONSTRAINT "PreviewJob_organizationId_assetId_fkey" FOREIGN KEY ("organizationId", "assetId") REFERENCES "dofida"."Asset"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AuditEvent" ADD CONSTRAINT "AuditEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."AuditEvent" ADD CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."OutboxEvent" ADD CONSTRAINT "OutboxEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ConsumerEffect" ADD CONSTRAINT "ConsumerEffect_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "dofida"."Organization"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."ConsumerEffect" ADD CONSTRAINT "ConsumerEffect_organizationId_eventId_fkey" FOREIGN KEY ("organizationId", "eventId") REFERENCES "dofida"."OutboxEvent"("organizationId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dofida"."WebSession" ADD CONSTRAINT "WebSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "dofida"."Profile"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

COMMIT;
