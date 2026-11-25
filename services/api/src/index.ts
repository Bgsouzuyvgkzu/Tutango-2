import { buildApp } from "./app";
const env = process.env;
const app = await buildApp({
  origin: env.ALLOWED_ORIGIN ?? "http://localhost:5180",
  supabaseUrl: env.SUPABASE_URL,
  supabaseKey: env.SUPABASE_PUBLISHABLE_KEY,
  gatewayUrl: env.OMNIROUTE_BASE_URL,
  gatewayKey: env.OMNIROUTE_API_KEY,
  model: env.OMNIROUTE_TUTOR_MODEL,
  minorProcessingApproved: env.AI_MINOR_PROCESSING_APPROVED === "true",
  liveUrl: env.OMNIROUTE_LIVE_URL,
  liveValidated: env.LIVE_BRIDGE_VALIDATED === "true",
  localTutorPreview: env.LOCAL_TUTOR_PREVIEW === 'true',
  reflectionModel: env.OMNIROUTE_REFLECTION_MODEL || undefined,
  reviewModel:env.OMNIROUTE_REVIEW_MODEL||undefined,
  planningModel:env.OMNIROUTE_PLANNING_MODEL||undefined,
  reviewMode:env.KIRO_REVIEW_MODE==='pipeline'?'pipeline':'segment',
  hedge:env.OMNIROUTE_HEDGE_BASE_URL&&env.OMNIROUTE_HEDGE_API_KEY?{alternate:{baseUrl:env.OMNIROUTE_HEDGE_BASE_URL,apiKey:env.OMNIROUTE_HEDGE_API_KEY,model:env.OMNIROUTE_TUTOR_MODEL!},afterMs:Number(env.OMNIROUTE_HEDGE_AFTER_MS||8000),firstBeat:true}:undefined,
  reasoningEffort: ['none','low','medium','high'].includes(env.OMNIROUTE_TUTOR_REASONING ?? '') ? env.OMNIROUTE_TUTOR_REASONING as 'none'|'low'|'medium'|'high' : undefined,
});
await app.listen({ port: Number(env.PORT ?? 8787), host: "127.0.0.1" });
console.info("Tutango API listening on loopback. No private prompt logging.");
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
