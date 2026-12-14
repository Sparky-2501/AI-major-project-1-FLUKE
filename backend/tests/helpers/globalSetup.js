/**
 * Uses MONGO_URI_TEST if you set it; otherwise starts a throwaway MongoDB in memory.
 * The database named in the URI is wiped, so never point this at real data.
 */
export default async function setup({ provide }) {
  if (process.env.MONGO_URI_TEST) {
    provide('mongoUri', process.env.MONGO_URI_TEST);
    return undefined;
  }
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const server = await MongoMemoryServer.create();
  provide('mongoUri', server.getUri('fluke_test'));
  return () => server.stop();
}
