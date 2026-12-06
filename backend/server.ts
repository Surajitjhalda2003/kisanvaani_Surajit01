import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { searchKnowledge } from './database/data';
import { closeVectorPool, searchKnowledgeVector } from './database/vector';
import { isLanguage } from './services/access';
import { SESSION_COOKIE } from './services/auth';
import { askQuestionForPrincipal } from './services/ask';
import { replyToEscalation } from './services/escalations';
import { embedText } from './services/embeddings';
import { dashboardFor } from './services/dashboard';
import { currentPrincipal } from './services/session';
import { failureEnvelope, successEnvelope } from './services/api-response';
import { nodeOriginIsAllowed, requestRateLimit } from './services/security';
import { closePersistencePool, databaseHealth } from './services/persistence';

const MAX_BODY_BYTES = 64 * 1024;
const PORT = Number(process.env.PORT || 4000);

class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > MAX_BODY_BYTES) throw new HttpError('Request body is too large.', 413);
    chunks.push(buffer);
  }
  try {
    if (!nodeOriginIsAllowed(request.headers)) {
      throw new HttpError('Cross-origin request blocked.', 403);
    }
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError('Expected a JSON object.', 400);
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError('Invalid JSON request body.', 400);
  }
}

function cookieValue(header: string | undefined, cookieName: string): string | undefined {
  const item = header?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  if (!item) return undefined;
  try {
    return decodeURIComponent(item.slice(cookieName.length + 1));
  } catch {
    return undefined;
  }
}

function requirePrincipal(request: IncomingMessage) {
  const principal = currentPrincipal(cookieValue(request.headers.cookie, SESSION_COOKIE));
  if (!principal) throw new HttpError('Sign in first.', 401);
  return principal;
}

async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const requestId = randomUUID();
  const startedAt = Date.now();
  const path = new URL(request.url || '/', 'http://localhost').pathname;
  let status = 200;

  try {
    if (request.method === 'GET' && path === '/health') {
      const database = await databaseHealth();
      if (database.configured && !database.reachable) {
        status = 503;
        sendJson(response, 503, failureEnvelope('Database is temporarily unavailable.', 503, requestId));
      } else {
        sendJson(response, 200, successEnvelope({ status: 'ok', service: 'kisanvaani-api', database }, requestId));
      }
      return;
    }
    if (request.method === 'GET' && path === '/api/dashboard') {
      sendJson(response, 200, successEnvelope(dashboardFor(requirePrincipal(request)), requestId));
      return;
    }

    const escalationMatch = path.match(/^\/api\/escalations\/([^/]+)$/);
    if (request.method === 'POST' && escalationMatch) {
      const principal = requirePrincipal(request);
      const limit = requestRateLimit(`api:${principal.id}`, 60, 60_000);
      if (!limit.allowed) throw new HttpError('Too many requests. Please wait before trying again.', 429);
      let id: string;
      try {
        id = decodeURIComponent(escalationMatch[1]);
      } catch {
        throw new HttpError('Invalid escalation ID.', 400);
      }
      const body = await readJson(request);
      const reply = typeof body.reply === 'string' ? body.reply.trim().slice(0, 1000) : '';
      if (!reply) throw new HttpError('Reply cannot be empty.', 400);
      const result = replyToEscalation(principal, id, reply);
      if (!result.ok) throw new HttpError(result.reason, result.status);
      sendJson(response, 200, successEnvelope({ escalation: result.escalation }, requestId));
      return;
    }
    if (request.method !== 'POST') throw new HttpError('Method not allowed.', 405);

    const principal = requirePrincipal(request);
    const body = await readJson(request);
    if (path === '/api/ask') {
      if (body.language !== undefined && !isLanguage(body.language)) {
        throw new HttpError('Unsupported language.', 400);
      }
      const question = typeof body.question === 'string' ? body.question : '';
      const inputMode = body.inputMode === 'voice' || body.inputMode === 'photo' ? body.inputMode : 'text';
      sendJson(
        response,
        200,
        successEnvelope(await askQuestionForPrincipal(principal, question, inputMode, body.language), requestId),
      );
      return;
    }
    if (path === '/api/knowledge/search') {
      const query = typeof body.query === 'string' ? body.query.trim().slice(0, 1000) : '';
      if (!query) throw new HttpError('query is required', 400);

      const embedding = await embedText(query);
      const vectorResult = embedding.embedding
        ? await searchKnowledgeVector(embedding.embedding, 5)
        : { configured: false, chunks: [] };
      const matches = vectorResult.chunks.length ? vectorResult.chunks : searchKnowledge(query, 5);
      sendJson(response, 200, successEnvelope({
        mode: vectorResult.chunks.length ? 'pgvector' : 'lexical',
        provider: embedding.model,
        providerConfigured: embedding.configured,
        providerError: embedding.error ?? vectorResult.error,
        vectorDatabaseConfigured: vectorResult.configured,
        chunks: matches.map((chunk) => ({
          source: chunk.source,
          page: chunk.page,
          text: chunk.text,
          documentId: chunk.documentId,
          documentVersion: chunk.documentVersion,
          language: chunk.language,
          superseded: chunk.superseded,
          ocrValidated: chunk.ocrValidated,
          ...('similarity' in chunk ? { similarity: chunk.similarity } : {}),
        })),
      }, requestId));
      return;
    }
    throw new HttpError('Not found.', 404);
  } catch (error) {
    if (error instanceof HttpError) {
      status = error.status;
      sendJson(response, status, failureEnvelope(error.message, status, requestId));
    } else {
      status = 500;
      console.error(JSON.stringify({
        level: 'error',
        service: 'kisanvaani-api',
        requestId,
        path,
        error: error instanceof Error ? error.name : 'unknown',
      }));
      sendJson(
        response,
        status,
        failureEnvelope('The API could not process this request. Please try again.', status, requestId),
      );
    }
  } finally {
    console.info(JSON.stringify({
      level: 'info',
      service: 'kisanvaani-api',
      requestId,
      method: request.method,
      path,
      status,
      durationMs: Date.now() - startedAt,
    }));
  }
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const server = createServer((request, response) => {
  void handleRequest(request, response);
});

server.listen(PORT, '0.0.0.0', () => {
  console.info(JSON.stringify({ level: 'info', service: 'kisanvaani-api', event: 'listening', port: PORT }));
});

process.on('SIGTERM', () => {
  server.close(() => {
    void Promise.all([closeVectorPool(), closePersistencePool()]).finally(() => process.exit(0));
  });
});
