export interface AppConfig {
  port: number;
  nodeEnv: string;
  frontendUrl: string;
  databaseUrl: string;
  redisUrl: string;
  encryptionKey: string;
  sessionJwtSecret: string;
  oauthStateSecret: string;
  spotify: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
  google: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
  apple: {
    teamId: string;
    keyId: string;
    privateKey: string;
  };
}

export default (): AppConfig => ({
  port: parseInt(process.env.PORT ?? '4000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  encryptionKey: process.env.ENCRYPTION_KEY ?? '',
  sessionJwtSecret: process.env.SESSION_JWT_SECRET ?? '',
  oauthStateSecret: process.env.OAUTH_STATE_SECRET ?? '',
  spotify: {
    clientId: process.env.SPOTIFY_CLIENT_ID ?? '',
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET ?? '',
    redirectUri: process.env.SPOTIFY_REDIRECT_URI ?? '',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI ?? '',
  },
  apple: {
    teamId: process.env.APPLE_TEAM_ID ?? '',
    keyId: process.env.APPLE_KEY_ID ?? '',
    privateKey: (process.env.APPLE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n'),
  },
});
