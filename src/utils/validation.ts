export const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const PHONE_REGEX = /^[0-9+\-\s().]{7,30}$/;

export interface ClientFormFields {
  client_name: string;
  client_rut: string;
  client_phone: string;
  client_email: string;
}

/** Valida dígito verificador chileno (módulo 11) y longitud mínima. */
export function isValidChileanRut(rawRut: string): boolean {
  const cleaned = rawRut.replace(/[^0-9kK]/g, '').toUpperCase();
  if (cleaned.length < 8 || cleaned.length > 9) return false;

  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  if (!/^\d+$/.test(body) || Number(body) < 1_000_000) return false;

  let sum = 0;
  let factor = 2;
  for (let i = body.length - 1; i >= 0; i -= 1) {
    sum += Number(body[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const rem = 11 - (sum % 11);
  const expected = rem === 11 ? '0' : rem === 10 ? 'K' : String(rem);
  return dv === expected;
}

/** Formatea un RUT chileno en formato XX.XXX.XXX-Y mientras se escribe o al salir. */
export function formatRutInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9);
  if (cleaned.length <= 1) return cleaned;
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1);
  const withDots = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${withDots}-${dv}`;
}

/** Valida los 4 campos compartidos del cliente (Nombre, RUT, Teléfono, Correo). */
export function validateClientFields(client: ClientFormFields): Record<string, string> {
  const errors: Record<string, string> = {};
  if (client.client_name.trim().length < 2) {
    errors.client_name = 'Ingresa el nombre completo del cliente (mínimo 2 caracteres).';
  }
  if (!isValidChileanRut(client.client_rut)) {
    errors.client_rut = 'Ingresa un RUT chileno válido (ej. 12.345.678-9).';
  }
  if (!PHONE_REGEX.test(client.client_phone.trim())) {
    errors.client_phone = 'Ingresa un teléfono válido del cliente (ej. +56 9 1234 5678).';
  }
  if (!EMAIL_REGEX.test(client.client_email.trim())) {
    errors.client_email = 'Ingresa un correo válido del cliente.';
  }
  return errors;
}
