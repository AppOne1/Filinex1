export type PropertyStatus = 'active' | 'inactive' | 'review';
export type AlarmSoundType = 'classic' | 'urgent' | 'gentle' | 'melody';
export type UserRole = 'admin' | 'agent';
export type AppFont = 'vazirmatn' | 'sahel' | 'shabnam';
export type AppTheme = 'default' | 'space' | 'sunset';
export type ActiveView =
  | 'dashboard'
  | 'properties'
  | 'requests'
  | 'banking'
  | 'archive'
  | 'settings';

export interface AlarmItem {
  id: string;
  title: string;
  description: string;
  date: string; // normalized YYYY/MM/DD Persian date in Latin digits
  time: string; // normalized HH:MM in Latin digits
  soundType: AlarmSoundType;
  isTriggered: boolean;
}

export interface VoiceNote {
  dataUrl: string; // validated data:audio/...
  mimeType: string;
  durationSec: number;
  transcript?: string;
  createdAt?: string;
}

export type VoiceEngineType = 'cloud-ai' | 'offline';

export interface VoiceDraftPayload<T> {
  fields: Partial<T>;
  voiceNote?: VoiceNote;
  extractedCount: number;
  engine: VoiceEngineType;
  transcript: string;
}

export interface Property {
  id?: number;
  ownerName: string;
  ownerPhone: string;
  title: string;
  type: string;
  deal: string;
  price: number;
  rent: number;
  area: number;
  address: string;
  features: string[];
  featuresCustom: string;
  buildYear: string;
  date: string;
  margin: string;
  streetWidth: string;
  colleagueName: string;
  colleaguePhone: string;
  colleagueOffice: string;
  desc: string;
  images: string[];
  status: PropertyStatus;
  isArchived: boolean;
  createdBy: string;
  alarms?: AlarmItem[];
  voiceNote?: VoiceNote;
}

export interface ClientRequest {
  id?: number;
  name: string;
  phone: string;
  type: string;
  deal: string;
  budget: number;
  rent: number;
  area: number;
  buildYear: string;
  date: string;
  margin: string;
  streetWidth: string;
  features: string[];
  featuresCustom: string;
  desc: string;
  createdBy: string;
  alarms?: AlarmItem[];
  voiceNote?: VoiceNote;
}

export interface BankCard {
  id?: number;
  title: string;
  number: string;
  owner: string;
  balance: number;
  note: string;
  color?: string;
}

export interface Transaction {
  id?: number;
  cardId: number;
  cardTitle?: string;
  type: 'درآمد' | 'هزینه';
  amount: number;
  title: string;
  propertyId?: number | null;
  propertyName: string;
  colleagueStatus: string;
  vatAmount: number;
  date: string;
}

export interface CrmLog {
  id?: number;
  entityId: string; // e.g. "property_12" or "request_5"
  desc: string;
  date: string;
}

export interface GeneralReminder {
  id?: number;
  title: string;
  time: string;
  date: string;
  done?: boolean;
}

export interface Agent {
  id?: number;
  name: string;
  username: string;
  passwordHash?: string;
  password?: string; // legacy support only
  role: UserRole;
}

export interface UserAccount {
  id?: number;
  username: string;
  passwordHash?: string;
  password?: string; // legacy support only
  answerHash?: string;
  answer?: string; // legacy support only
  role?: UserRole;
}

export interface SessionUser {
  username: string;
  name: string;
  role: UserRole;
}

export interface AppConfig {
  id: number;
  agencyName: string;
  agencyPhone: string;
  agencyAddress: string;
  propertyTypes: string[];
  dealTypes: string[];
  features: string[];
  proUnlocked?: boolean;
  deviceId?: string;
  proLicenseKey?: string;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface TriggeredAlarmAlert {
  entityType: 'property' | 'request';
  entityId: number;
  entityTitle: string;
  alarm: AlarmItem;
}
