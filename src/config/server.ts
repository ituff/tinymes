export interface ServerConfig {
  host: string;
  port: number;
  logger: boolean | object;
  trustProxy: boolean;
}

export interface CorsConfig {
  origin: boolean | string | string[];
  credentials: boolean;
}

export interface RateLimitConfig {
  max: number;
  timeWindow: string;
}

export interface AppConfig {
  server: ServerConfig;
  cors: CorsConfig;
  rateLimit: RateLimitConfig;
  environment: string;
}

export function getServerConfig(): AppConfig {
  const env = process.env.NODE_ENV || 'development';
  const isDevelopment = env === 'development';
  const isTest = env === 'test';

  return {
    server: {
      host: process.env.HOST || '0.0.0.0',
      port: parseInt(process.env.PORT || '3000', 10),
      logger: isTest ? false : isDevelopment ? true : {
        level: 'info',
        transport: {
          target: 'pino-pretty',
          options: {
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
          },
        },
      },
      trustProxy: process.env.TRUST_PROXY === 'true',
    },
    cors: {
      origin: isDevelopment ? true : (process.env.CORS_ORIGIN?.split(',') || false),
      credentials: true,
    },
    rateLimit: {
      max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
      timeWindow: process.env.RATE_LIMIT_WINDOW || '1 minute',
    },
    environment: env,
  };
}