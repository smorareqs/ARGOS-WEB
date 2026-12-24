import { LOCALE, tr } from '../../../core/i18n/i18n';

/**
 * Chat (W-M1, fase06.md §2). El módulo `chat` es de Persona B; la web espera
 * este contrato (documentado en avance.md "Para B") y mientras tanto usa el
 * mock (bandera `chat` de MOCK_MODULES).
 */

export type ConversationKind = 'internal' | 'guest';

export interface ChatParticipant {
  readonly type: 'user' | 'guest';
  readonly id: string;
  readonly name: string;
  readonly role: string | null;
  readonly photo_url: string | null;
}

/** La reserva de una conversación con huésped (panel de contexto). */
export interface ChatReservation {
  readonly id: string;
  readonly code: string;
  readonly property_code: string;
  readonly property_name: string;
  readonly check_in_date: string;
  readonly check_out_date: string;
  readonly status: string;
  readonly guest_name: string;
  readonly guests_count: number;
}

/** Foto o video de un mensaje (fase07.md §4.6); la URL viene firmada (15 min). */
export interface ChatAttachment {
  readonly file_id: string;
  readonly kind: 'image' | 'video';
  readonly content_type: string;
  readonly url: string;
  readonly size_bytes: number;
  readonly name: string;
}

/** Límites de adjuntos (los mismos del módulo de archivos: `chat/photo` y `chat/video`). */
export const CHAT_FILES = {
  max: 10,
  image: { types: ['image/png', 'image/jpeg', 'image/webp'], maxBytes: 15 * 1024 * 1024 },
  video: { types: ['video/mp4', 'video/quicktime', 'video/webm'], maxBytes: 100 * 1024 * 1024 },
} as const;

/** Por qué no se puede adjuntar un archivo, o null si se puede. */
export function attachmentProblem(f: File): string | null {
  const image = (CHAT_FILES.image.types as readonly string[]).includes(f.type);
  const video = (CHAT_FILES.video.types as readonly string[]).includes(f.type);
  if (!image && !video) return tr('{0}: solo fotos (PNG, JPG, WebP) o videos (MP4, MOV, WebM).', f.name);
  if (image && f.size > CHAT_FILES.image.maxBytes) return tr('{0}: las fotos pueden pesar hasta 15 MB.', f.name);
  if (video && f.size > CHAT_FILES.video.maxBytes) return tr('{0}: los videos pueden pesar hasta 100 MB.', f.name);
  return null;
}

export interface ChatMessage {
  readonly id: string;
  readonly conversation_id: string;
  readonly sender_type: 'user' | 'guest';
  readonly sender_id: string;
  readonly sender_name: string;
  readonly body: string | null;
  readonly attachments: readonly ChatAttachment[];
  readonly created_at: string;
  /** true: lo mandó quien tiene la sesión. */
  readonly mine: boolean;
}

export interface Conversation {
  readonly id: string;
  readonly kind: ConversationKind;
  readonly title: string;
  readonly reservation: ChatReservation | null;
  readonly participants: readonly ChatParticipant[];
  readonly last_message: ChatMessage | null;
  readonly last_message_at: string | null;
  readonly unread: number;
  readonly is_archived: boolean;
}

export interface ChatPerson {
  readonly id: string;
  readonly name: string;
  readonly role: string | null;
}

export interface NewConversation {
  readonly title?: string;
  readonly user_ids: readonly string[];
}

/** Respuestas rápidas de arranque (cada empresa las edita; se guardan en este navegador). */
export const DEFAULT_REPLIES: readonly string[] = [
  tr('¡Hola! Bienvenido. Cualquier cosa que necesites, escríbenos por aquí.'),
  tr('Tu check-in es desde las 15:00. Te esperamos.'),
  tr('Recuerda que el check-out es a las 11:00.'),
  tr('Ya va alguien en camino a revisarlo.'),
  tr('Gracias por avisar, lo resolvemos en seguida.'),
];

/** "Hoy", "Ayer" o la fecha, para separar los mensajes por día. */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const key = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (key(d) === key(now)) return tr('Hoy');
  if (key(d) === key(yesterday)) return tr('Ayer');
  return d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
}
