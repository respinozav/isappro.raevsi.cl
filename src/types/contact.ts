export type FormType = 'commercial' | 'support';

export type TeamSize = '1–10' | '11–50' | '51–250' | '250+';

export type SupportPriority = 'normal' | 'alta' | 'critica';

export type ContactPreference = 'email' | 'telefono';

export interface SubmissionRecord {
  reference: string;
  form_type: FormType;
  full_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  service: string | null;
  team_size: string | null;
  client_code: string | null;
  category: string | null;
  priority: SupportPriority | null;
  sla_estimate: string | null;
  contact_preference: ContactPreference | null;
  subject: string;
  message: string;
  created_at: string;
}

export interface SubmissionsResponse {
  items: SubmissionRecord[];
  counts: {
    total: number;
    commercial: number;
    support: number;
  };
}

export interface SubmissionCreateResponse {
  ok: boolean;
  message: string;
  submission: SubmissionRecord;
}

export interface ApiErrorResponse {
  error?: string;
  field_errors?: Record<string, string>;
}

export interface BackendSourceResponse {
  stdlib: string;
  fastapi: string;
}

export const COMMERCIAL_SERVICES = [
  'Auditoría y Cumplimiento',
  'Certificación y Aprobaciones',
  'Consultoría Operativa',
  'Integración Tecnológica',
  'Alianza Estratégica',
] as const;

export const TEAM_SIZES: readonly TeamSize[] = ['1–10', '11–50', '51–250', '250+'];

export const SUPPORT_CATEGORIES = [
  'Soporte técnico',
  'Validación / Trámite',
  'Facturación',
  'Consulta general',
] as const;
