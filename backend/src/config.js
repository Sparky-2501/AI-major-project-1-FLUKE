const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const RESERVED_PATHS = ['auth', 'me', 'resume', 'interviews', 'roadmaps', 'topics', 'exams', 'questions', 'speech', 'content', 'health'];

export function loadConfig(env = process.env) {
  const config = {
    port: int(env.PORT, 5000),
    corsOrigin: (env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
    mongoUri: env.MONGO_URI || 'mongodb://127.0.0.1:27017/fluke',
    jwtSecret: env.JWT_SECRET || '',
    jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
    llm: {
      provider: env.LLM_PROVIDER || 'ollama',
      model: env.LLM_MODEL || 'qwen2.5:7b',
      verifierModel: env.LLM_VERIFIER_MODEL || '',
      ollamaUrl: env.OLLAMA_URL || 'http://127.0.0.1:11434',
      numCtx: int(env.OLLAMA_NUM_CTX, 8192),
      timeoutMs: int(env.LLM_TIMEOUT_MS, 180000),
      jsonMode: env.LLM_JSON_MODE !== 'false',
      baseUrl: env.LLM_BASE_URL || '',
      apiKey: env.LLM_API_KEY || '',
    },
    hf: {
      token: env.HF_TOKEN || '',
      apiBase: env.HF_API_BASE || 'https://router.huggingface.co/hf-inference/models',
      embeddingsProvider: env.EMBEDDINGS_PROVIDER || 'none',
      embeddingsModel: env.EMBEDDINGS_MODEL || '',
      sttProvider: env.STT_PROVIDER || 'none',
      sttModel: env.STT_MODEL || '',
    },
    admin: {
      path: (env.ADMIN_PATH || '').trim(),
      password: env.ADMIN_PASSWORD || '',
      jwtSecret: env.ADMIN_JWT_SECRET || '',
    },
    youtubeApiKey: env.YOUTUBE_API_KEY || '',
    interview: {
      maxFollowUps: int(env.MAX_FOLLOWUPS, 2),
      weakThreshold: int(env.WEAK_SCORE_THRESHOLD, 6),
    },
    production: env.NODE_ENV === 'production',
    // How many proxies sit in front of the API (hosting platforms use 1). Needed for correct client IPs.
    trustProxy: env.TRUST_PROXY === undefined ? (env.NODE_ENV === 'production' ? 1 : false) : /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY === 'true',
    rateLimit: env.NODE_ENV !== 'test',
  };
  if (config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET is missing or shorter than 32 characters. See .env.example.');
  }
  if (config.production) {
    if (/localhost|127\.0\.0\.1/.test(config.mongoUri)) throw new Error('MONGO_URI still points at localhost. Use your MongoDB Atlas URL.');
    if (config.corsOrigin.some((o) => /localhost|127\.0\.0\.1/.test(o))) {
      throw new Error('CORS_ORIGIN still points at localhost. Set it to your deployed frontend address.');
    }
  }
  const admin = config.admin;
  admin.enabled = Boolean(admin.path);
  if (admin.enabled) {
    if (!/^[a-z0-9-]{6,40}$/.test(admin.path)) throw new Error('ADMIN_PATH must be 6-40 characters: a-z, 0-9 and "-".');
    if (RESERVED_PATHS.includes(admin.path)) throw new Error(`ADMIN_PATH cannot be "${admin.path}".`);
    if (admin.password.length < 16) throw new Error('ADMIN_PASSWORD must be at least 16 characters.');
    if (admin.jwtSecret.length < 32 || admin.jwtSecret === config.jwtSecret) {
      throw new Error('ADMIN_JWT_SECRET must be 32+ characters and different from JWT_SECRET.');
    }
  }
  return config;
}
