import { UploadedFile } from '../screenplay/interactions';

// PNG de 1×1 y PDF mínimo, válidos para las comprobaciones de tipo de la API.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PDF = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n';

export const aPhoto = (name = 'foto.png'): UploadedFile => ({ name, mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
export const aPdf = (name = 'documento.pdf'): UploadedFile => ({ name, mimeType: 'application/pdf', buffer: Buffer.from(PDF) });
