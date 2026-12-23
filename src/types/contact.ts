export type FormType = 'agente_libre' | 'contacto_directo';

export interface SubmissionRecord {
  reference: string;
  form_type: FormType;
  agent_name: string | null;
  agent_phone: string | null;
  agent_email: string | null;
  client_name: string;
  client_rut: string;
  client_phone: string;
  client_email: string;
  created_at: string;
}

export interface SubmissionsResponse {
  items: SubmissionRecord[];
  counts: {
    total: number;
    agente_libre: number;
    contacto_directo: number;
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
