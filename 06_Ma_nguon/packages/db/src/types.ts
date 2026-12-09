import type {
  AIContext,
  AICitation,
  AIAnswerBlock,
  AIRequestState,
  ClaimStance,
  FeedbackCategory,
  FeedbackSeverity,
  FeedbackState,
  FidelityType,
  Locale,
  QuestionType,
  ReleaseState,
  RenditionLevel,
  ReviewDecision,
  RevisionStatus,
  RightsPurpose,
  ScaleStatus,
  ScoringMode,
  StaffRole,
  SubjectKind,
} from "@bt3d/contracts";

export interface StaffUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  twoFactorEnabled: boolean;
  totpSecret: string;
  disabledAt: string | null;
}

export interface RoleAssignmentRecord {
  id: string;
  userId: string;
  exhibitionId: string | null;
  role: StaffRole;
  active: boolean;
}

export interface StaffSessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  mfaVerified: boolean;
  expiresAt: string;
}

export interface StaffInvitationRecord {
  id: string;
  tokenHash: string;
  email: string;
  exhibitionId: string | null;
  role: StaffRole;
  expiresAt: string;
  usedAt: string | null;
}

export interface ExhibitionRecord {
  id: string;
  slug: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  operatorName: string;
  activeReleaseId: string | null;
  contentEpoch: number;
  rowVersion: number;
}

export interface ArtifactRecord {
  id: string;
  exhibitionId: string;
  stableCode: string;
  slug: string;
  zoneCode: string;
  archivedAt: string | null;
}

export interface ArtifactRevisionRecord {
  id: string;
  artifactId: string;
  revisionNo: number;
  locale: Locale;
  title: string;
  summary: string;
  body: string;
  periodLabel: string;
  startYear: number | null;
  endYear: number | null;
  calendarConvention: string;
  uncertainty: string | null;
  fidelityType: FidelityType;
  assumptions: string | null;
  repository: string | null;
  collectionCode: string | null;
  credit: string | null;
  suggestedQuestions: string[];
  dimensionsNote: string | null;
  dimensionsVerified: boolean;
  materialCodes: string[];
  aliases: string[];
  status: RevisionStatus;
  contentHash: string;
  rowVersion: number;
  authorId: string;
  createdAt: string;
}

export interface RoomRecord {
  id: string;
  exhibitionId: string;
  stableCode: string;
}

export interface RoomRevisionRecord {
  id: string;
  roomId: string;
  revisionNo: number;
  locale: Locale;
  title: string;
  description: string;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  status: RevisionStatus;
  contentHash: string;
  rowVersion: number;
}

export interface CameraPresetRecord {
  id: string;
  roomRevisionId: string | null;
  assetVersionId: string | null;
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  limits: { minDistance: number; maxDistance: number; minPolarAngle: number; maxPolarAngle: number };
}

export interface WaypointRecord {
  id: string;
  roomRevisionId: string;
  code: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  adjacencyIds: string[];
  order: number;
}

export interface ScenePlacementRecord {
  id: string;
  roomRevisionId: string;
  artifactRevisionId: string;
  assetVersionId: string | null;
  cameraPresetId: string | null;
  transform: {
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
  };
  order: number;
}

export interface SourceRevisionRecord {
  id: string;
  sourceId: string;
  ownerOrg: string;
  canonicalUrl: string | null;
  revisionNo: number;
  title: string;
  approvedText: string;
  locatorMap: Record<string, string>;
  contentHash: string;
  status: RevisionStatus;
}

export interface ClaimEvidenceRecord {
  id: string;
  artifactRevisionId: string;
  claimKey: string;
  claimText: string;
  sourceRevisionId: string;
  locatorId: string;
  stance: ClaimStance;
}

export interface RightsRecordEntry {
  id: string;
  subjectType: SubjectKind;
  subjectId: string;
  evidenceKey: string;
  reviewDueAt: string | null;
  status: RevisionStatus;
  rowVersion: number;
  grants: Array<{ purpose: RightsPurpose; allowed: boolean; validUntil: string | null }>;
}

export interface AssetVersionRecord {
  id: string;
  assetId: string;
  exhibitionId: string;
  kind: "MODEL_3D" | "IMAGE" | "AUDIO";
  masterKey: string;
  masterHash: string;
  rightsId: string;
  scaleStatus: ScaleStatus;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  unitScale: number;
  status: RevisionStatus;
  metrics: {
    triangleCount: number;
    drawCallsEstimate: number;
    textureCount: number;
    maxTextureSize: number;
  };
  approvedExtensions: string[];
  renditions: Array<{
    level: RenditionLevel;
    immutableKey: string;
    hash: string;
    bytes: number;
  }>;
}

export interface HotspotSetRecord {
  id: string;
  assetVersionId: string;
  contentHash: string;
  status: RevisionStatus;
  rowVersion: number;
  hotspots: Array<{
    id: string;
    nodePath: string;
    localPosition: [number, number, number];
    normal: [number, number, number];
    imageAssetVersionId: string | null;
    sourceRefs: string[];
    labels: Record<Locale, { title: string; text: string; sourceRevisionId: string | null }>;
  }>;
}

export interface TourRevisionRecord {
  id: string;
  tourId: string;
  exhibitionId: string;
  slug: string;
  revisionNo: number;
  locale: Locale;
  title: string;
  learningObjective: string;
  estimatedDurationSeconds: number;
  contentHash: string;
  status: RevisionStatus;
  rowVersion: number;
  steps: Array<{
    stepNo: number;
    artifactRevisionId: string;
    cameraPresetId: string | null;
    scriptRevisionId: string | null;
    narrationSummary: string;
  }>;
}

export interface ScriptRevisionRecord {
  id: string;
  locale: Locale;
  text: string;
  sourceRefs: string[];
  status: RevisionStatus;
}

export interface AudioRevisionRecord {
  id: string;
  scriptRevisionId: string;
  assetVersionId: string;
  voiceRightsId: string;
  locale: Locale;
  status: RevisionStatus;
  rowVersion: number;
}

export interface QuizRevisionRecord {
  id: string;
  exhibitionId: string;
  tourId: string;
  locale: Locale;
  title: string;
  contentHash: string;
  status: RevisionStatus;
  rowVersion: number;
  questions: Array<{
    id: string;
    prompt: string;
    questionType: QuestionType;
    scoringMode: ScoringMode;
    explanation: string;
    sourceRefs: string[];
    options: Array<{ id: string; text: string; isCorrect: boolean }>;
  }>;
}

export interface TranslationRevisionRecord {
  id: string;
  subjectKind: SubjectKind;
  subjectId: string;
  baseRevisionId: string;
  baseContentHash: string;
  targetLocale: Locale;
  title: string;
  summary: string;
  body: string;
  translatedFields: Record<string, string>;
  status: RevisionStatus;
  rowVersion: number;
}

export interface KnowledgeChunkRecord {
  id: string;
  generationId: string;
  exhibitionId: string;
  artifactRevisionId: string | null;
  sourceRevisionId: string;
  sourceTitle: string;
  locatorId: string;
  locale: Locale;
  text: string;
  normalizedText: string;
  embedding: number[];
  sendToProvider: boolean;
}

export interface ReviewRecord {
  id: string;
  subjectKind: SubjectKind;
  subjectRevisionId: string;
  reviewedHash: string;
  actorId: string;
  decision: ReviewDecision;
  notes: string;
  selfReview: boolean;
  createdAt: string;
}

export interface ReleaseRecord {
  id: string;
  exhibitionId: string;
  releaseNo: number;
  state: ReleaseState;
  manifestHash: string;
  publishedAt: string | null;
  replacedAt: string | null;
  withdrawnAt: string | null;
  artifactRevisionIds: string[];
  roomRevisionIds: string[];
  tourRevisionIds: string[];
  knowledgeGenerationId: string | null;
}

export interface VisitorSessionRecord {
  id: string;
  tokenHash: string;
  csrfToken: string;
  noticeVersion: string;
  createdAt: string;
  expiresAt: string;
  deletedAt: string | null;
}

export interface AIRequestRecord {
  id: string;
  visitorSessionId: string;
  idempotencyKey: string;
  payloadHash: string;
  questionText: string;
  context: AIContext;
  acceptedEpoch: number;
  state: AIRequestState;
  answerBlocks: AIAnswerBlock[];
  citations: AICitation[];
  suggestedHotspotIds: string[];
  refusalReason: string | null;
  nextActions: string[];
  topCosineScore: number | null;
  events: Array<{ eventId: number; state: AIRequestState; timestamp: string }>;
  rowVersion: number;
  expiresAt: string;
  createdAt: string;
}

export interface FeedbackRecord {
  id: string;
  sessionId: string | null;
  receiptHash: string;
  exhibitionId: string;
  context: Record<string, unknown>;
  category: FeedbackCategory;
  severity: FeedbackSeverity;
  text: string;
  consentEvidence: boolean;
  selectedExcerpts: string[];
  state: FeedbackState;
  assigneeId: string | null;
  fixRevisionId: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface DeletionRequestRecord {
  id: string;
  subjectTokenHash: string;
  requestedAt: string;
  state: "COMPLETED";
  completedAt: string;
  tombstone: Record<string, unknown>;
}

export interface DeletionJournalEntry {
  id: string;
  journalKey: string;
  sha256: string;
  expiresAt: string;
  createdAt: string;
}

export interface BudgetPeriodRecord {
  id: string;
  periodKey: string;
  capUsd: number;
  actualUsd: number;
  reservedUsd: number;
  currency: "USD";
  rowVersion: number;
}

export interface BudgetLedgerRecord {
  id: string;
  periodId: string;
  entryType: "RESERVE" | "DEBIT" | "RELEASE" | "ADJUSTMENT";
  amountUsd: number;
  reason: string;
  createdAt: string;
}

export interface JobRecordEntry {
  id: string;
  businessKey: string;
  kind: "asset.poster" | "knowledge.index" | "ai.generate" | "privacy.delete";
  state: "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "DEAD";
  attempt: number;
  errorCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEventRecord {
  id: string;
  actorId: string | null;
  action: string;
  entityRef: string;
  beforeHash: string | null;
  afterHash: string | null;
  reason: string | null;
  createdAt: string;
}

export interface AnalyticsEventRecord {
  id: string;
  dedupeId: string;
  sessionPseudonym: string;
  event: string;
  releaseId: string;
  exhibitionId: string;
  createdAt: string;
}

export interface RateLimitBucketRecord {
  scopeKey: string;
  windowStart: string;
  windowSeconds: number;
  count: number;
  expiresAt: string;
}

export interface UploadTicketRecord {
  id: string;
  uploaderId: string;
  exhibitionId: string;
  kind: "MODEL_3D" | "IMAGE" | "AUDIO";
  key: string;
  expectedBytes: number;
  expectedHash: string;
  mime: string;
  rightsId: string;
  expiresAt: string;
  finalizedAt: string | null;
}

export interface MuseumStoreData {
  staffUsers: StaffUserRecord[];
  roleAssignments: RoleAssignmentRecord[];
  staffSessions: StaffSessionRecord[];
  staffInvitations: StaffInvitationRecord[];
  exhibitions: ExhibitionRecord[];
  artifacts: ArtifactRecord[];
  artifactRevisions: ArtifactRevisionRecord[];
  materials: Array<{ code: string; labelVi: string; labelEn: string }>;
  rooms: Array<{ id: string; exhibitionId: string; stableCode: string }>;
  roomRevisions: RoomRevisionRecord[];
  cameraPresets: CameraPresetRecord[];
  waypoints: WaypointRecord[];
  placements: ScenePlacementRecord[];
  sources: SourceRevisionRecord[];
  claims: ClaimEvidenceRecord[];
  rights: RightsRecordEntry[];
  assetVersions: AssetVersionRecord[];
  hotspotSets: HotspotSetRecord[];
  tours: TourRevisionRecord[];
  scripts: ScriptRevisionRecord[];
  audios: AudioRevisionRecord[];
  quizzes: QuizRevisionRecord[];
  translations: TranslationRevisionRecord[];
  knowledgeChunks: KnowledgeChunkRecord[];
  reviews: ReviewRecord[];
  releases: ReleaseRecord[];
  visitorSessions: VisitorSessionRecord[];
  aiRequests: AIRequestRecord[];
  feedbacks: FeedbackRecord[];
  deletionRequests: DeletionRequestRecord[];
  deletionJournals: DeletionJournalEntry[];
  budgetPeriods: BudgetPeriodRecord[];
  budgetLedgers: BudgetLedgerRecord[];
  jobs: JobRecordEntry[];
  auditEvents: AuditEventRecord[];
  analyticsEvents: AnalyticsEventRecord[];
  rateLimitBuckets: RateLimitBucketRecord[];
  uploadTickets: UploadTicketRecord[];
}
