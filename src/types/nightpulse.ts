export type UserRole =
  | 'traveller'
  | 'trusted_contact'
  | 'moderator'
  | 'campus_security'
  | 'civic_authority'
  | 'admin';

export type LanguageCode = 'en' | 'hi' | 'kn';

export type TravelMode = 'WALKING' | 'TRANSIT' | 'DRIVING' | 'TWO_WHEELER';

export type DepartureWindow = 'daytime' | 'evening' | 'late_night' | 'early_morning';

export type ConfidenceLevel = 'High' | 'Moderate' | 'Limited';

export type JourneyStatus =
  | 'planned'
  | 'in_progress'
  | 'paused'
  | 'check_in_due'
  | 'arrived'
  | 'completed'
  | 'delayed'
  | 'assistance_requested'
  | 'cancelled';

export interface ScoringWeights {
  lightingCoverage: number;
  roadActivity: number;
  publicTransport: number;
  openServices: number;
  verifiedReportsPenalty: number;
}

export interface RouteSegmentEvidence {
  id: string;
  name: string;
  lengthMeters: number;
  lightingStatus: 'mapped_operational' | 'partial_outage' | 'unmapped';
  lightingPercent: number;
  nearbyOpenPlaces: number;
  transitDistanceMeters: number;
  activeReportsCount: number;
  segmentScore: number;
  confidence: ConfidenceLevel;
  lastVerifiedAt: string;
  explanation: string;
  missingData: string[];
}

export interface AssessedRoute {
  id: string;
  label: string;
  summary: string;
  distanceMeters: number;
  durationMillis: number;
  intelligenceScore: number;
  confidenceLevel: ConfidenceLevel;
  confidencePercent: number;
  dataFreshnessLabel: string;
  lightingCoveragePercent: number;
  openServicesCount: number;
  transitStopsCount: number;
  verifiedReportCount: number;
  positiveIndicators: string[];
  cautions: string[];
  missingInformation: string[];
  limitations: string[];
  explanation: string;
  segments: RouteSegmentEvidence[];
  path: Array<{ lat: number; lng: number }>;
  isFallbackDemo?: boolean;
}

export interface TrustedContact {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  relationship: string;
  priority: 'primary' | 'secondary' | 'campus';
  shareJourney: boolean;
  emergencyAlert: boolean;
  status: 'active' | 'pending' | 'paused';
  availabilityNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JourneyMilestone {
  id: string;
  label: string;
  reached: boolean;
  checkedInAt?: string;
}

export interface JourneySession {
  id: string;
  ownerId: string;
  originLabel: string;
  destinationLabel: string;
  travelMode: TravelMode;
  selectedRouteLabel: string;
  intelligenceScore: number;
  confidenceLevel: ConfidenceLevel;
  status: JourneyStatus;
  expectedArrival: string;
  milestones: JourneyMilestone[];
  shareLinkToken?: string;
  shareLinkExpiresAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleVerificationRecord {
  id: string;
  ownerId: string;
  registrationNumber: string;
  category: 'cab' | 'auto_rickshaw' | 'bus' | 'shuttle' | 'two_wheeler' | 'other';
  provider: string;
  driverName: string;
  pickupLocation: string;
  expectedDestination: string;
  ocrExtractedText?: string;
  comparisonStatus:
    | 'entered'
    | 'details_compared'
    | 'mismatch_detected'
    | 'official_verification_unavailable';
  mismatchNotes?: string;
  createdAt: string;
}

export type ReportCategory =
  | 'broken_streetlight'
  | 'poorly_lit_road'
  | 'road_construction'
  | 'damaged_footpath'
  | 'isolated_area'
  | 'obstructed_pathway'
  | 'public_facility_issue'
  | 'other';

export type ReportStatus =
  | 'submitted'
  | 'pending_moderation'
  | 'under_review'
  | 'community_corroborated'
  | 'verified_by_moderator'
  | 'forwarded_to_authority'
  | 'resolved'
  | 'rejected'
  | 'expired';

export interface CommunityReport {
  id: string;
  authorId: string;
  anonymous: boolean;
  category: ReportCategory;
  title: string;
  description: string;
  locationLabel: string;
  lat: number;
  lng: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: ReportStatus;
  corroborationCount: number;
  aiSummary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InfrastructureIssue {
  id: string;
  title: string;
  area: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  priorityScore: number;
  status: 'open' | 'assigned' | 'in_progress' | 'resolved' | 'closed';
  department: string;
  reportCount: number;
  resolutionNotes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmergencyEvent {
  id: string;
  ownerId: string;
  status:
    | 'prepared'
    | 'sending'
    | 'delivered'
    | 'failed'
    | 'awaiting_acknowledgment'
    | 'cancelled'
    | 'resolved';
  lastKnownLabel: string;
  deliveryChannel: 'gmail' | 'local_queue' | 'manual_call';
  deliverySummary: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedPlace {
  id: string;
  ownerId: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
  category: 'home' | 'campus' | 'work' | 'transit' | 'other';
  createdAt: string;
}

export interface StreetlightAsset {
  id: string;
  poleCode: string;
  lat: number;
  lng: number;
  corridor: string;
  status: 'operational' | 'reported_outage' | 'maintenance_scheduled' | 'unverified';
  lastVerifiedAt: string;
}

export interface PublicFacilityPin {
  id: string;
  name: string;
  kind: 'pharmacy' | 'hospital' | 'transit' | 'police_post' | 'open_shop';
  lat: number;
  lng: number;
  openStatus: string;
  source: string;
  verifiedAt: string;
}

export interface OfflineQueuedItem {
  id: string;
  type: 'check_in' | 'community_report' | 'arrival_confirm';
  payload: Record<string, unknown>;
  queuedAt: string;
  status: 'queued' | 'synced' | 'failed';
}

export interface PrivacyPreferences {
  preferredLanguage: LanguageCode;
  locationSharingEnabled: boolean;
  aiPersonalizationEnabled: boolean;
  accessibilityNeeds: string;
  emergencyMessage: string;
  phone: string;
}

export interface AuditLogEntry {
  id: string;
  actorRole: UserRole;
  action: string;
  target: string;
  timestamp: string;
  outcome: 'allowed' | 'blocked';
}
