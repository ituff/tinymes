import { FastifyRequest, FastifyReply } from 'fastify';

export async function requestLogger(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const start = Date.now();

  // Add response time to reply
  reply.header('X-Response-Time', '0ms');

  // Log request start
  request.log.info({
    method: request.method,
    url: request.url,
    userAgent: request.headers['user-agent'],
    ip: request.ip,
  }, 'Request started');

  // Hook to log response
  reply.addHook('onSend', async (request, reply, payload) => {
    const duration = Date.now() - start;
    reply.header('X-Response-Time', `${duration}ms`);

    request.log.info({
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      responseTime: duration,
    }, 'Request completed');

    return payload;
  });
}