import { Injectable, inject } from '@angular/core';
import { ApiError } from '../../../core/http/api-error';
import { ApiClient } from '../../../core/http/http-api';
import { Page } from '../../../core/http/page';
import { FilesApi } from '../../../core/http/files-api';
import { ChatAttachment, ChatMessage, ChatPerson, Conversation, ConversationKind, NewConversation } from '../models/chat.model';
import { tr } from '../../../core/i18n/i18n';

/**
 * Chat interno y con huéspedes (W-M1). Contrato que la web espera de
 * Persona B (fase06.md §2.3, detalle en avance.md "Para B"):
 * `GET /chat/conversations?kind=`, `GET /chat/conversations/{id}/messages?before=`,
 * `POST /chat/conversations/{id}/messages`, `POST /chat/conversations/{id}/read` y
 * `POST /chat/conversations`. El tiempo real llega por `WS /ws` (evento
 * `chat.message`); sin socket, la pantalla consulta cada 15 s.
 */
export abstract class ChatApi {
  abstract conversations(kind: ConversationKind): Promise<readonly Conversation[]>;
  abstract messages(conversationId: string, before?: string): Promise<Page<ChatMessage>>;
  /** Texto, adjuntos (fotos y videos, máximo 10) o ambos. */
  abstract send(conversationId: string, body: string, files?: readonly File[]): Promise<ChatMessage>;
  abstract read(conversationId: string): Promise<void>;
  abstract create(c: NewConversation): Promise<Conversation>;
  /** Personas de la empresa para una conversación interna nueva. */
  abstract people(): Promise<readonly ChatPerson[]>;
}

/** Mensaje como lo manda hoy la API: una foto por mensaje, en `file_url`. */
export type WireMessage = Omit<ChatMessage, 'attachments'> & { readonly attachments?: readonly ChatAttachment[]; readonly file_url?: string | null };
type WireConversation = Omit<Conversation, 'last_message'> & { readonly last_message: WireMessage | null };

/** Lleva el mensaje al contrato de la fase 7 (`attachments`), que la API aún no tiene. */
export function toMessage({ file_url, ...m }: WireMessage): ChatMessage {
  const photo: ChatAttachment[] = file_url ? [{ file_id: m.id, kind: 'image', content_type: 'image/jpeg', url: file_url, size_bytes: 0, name: tr('Foto') }] : [];
  return { ...m, attachments: m.attachments ?? photo };
}
const toConversation = (c: WireConversation): Conversation => ({ ...c, last_message: c.last_message && toMessage(c.last_message) });

@Injectable()
export class HttpChatApi extends ChatApi {
  private readonly http = inject(ApiClient);
  private readonly files = inject(FilesApi);

  async conversations(kind: ConversationKind): Promise<readonly Conversation[]> {
    return (await this.http.get<Page<WireConversation>>('/chat/conversations', { kind })).items.map(toConversation);
  }
  async messages(id: string, before?: string): Promise<Page<ChatMessage>> {
    const page = await this.http.get<Page<WireMessage>>(`/chat/conversations/${id}/messages`, before ? { before, limit: '50' } : { limit: '50' });
    return { ...page, items: page.items.map(toMessage) };
  }
  /** La API acepta una foto por mensaje y no videos: varias fotos salen en mensajes seguidos. */
  async send(id: string, body: string, files: readonly File[] = []): Promise<ChatMessage> {
    if (files.some((f) => f.type.startsWith('video/'))) throw new ApiError(422, tr('Los videos todavía no se pueden enviar. Quita el video y manda las fotos.'));
    const fileIds = await Promise.all(files.map((f) => this.files.upload(f, { module: 'chat', kind: 'image' })));
    const post = (b: object) => this.http.post<WireMessage>(`/chat/conversations/${id}/messages`, b);
    let last = await post({ ...(body ? { body } : {}), ...(fileIds[0] ? { file_id: fileIds[0] } : {}) });
    for (const file_id of fileIds.slice(1)) last = await post({ file_id });
    return toMessage(last);
  }
  async read(id: string): Promise<void> {
    await this.http.post(`/chat/conversations/${id}/read`);
  }
  async create(c: NewConversation): Promise<Conversation> {
    return toConversation(await this.http.post<WireConversation>('/chat/conversations', { kind: 'internal', ...c }));
  }
  async people(): Promise<readonly ChatPerson[]> {
    const page = await this.http.get<Page<{ user_id: string | null; full_name: string; position: string | null; termination_date: string | null }>>('/employees', { limit: '500' });
    return page.items.filter((e) => e.user_id && !e.termination_date).map((e) => ({ id: e.user_id as string, name: e.full_name, role: e.position }));
  }
}
