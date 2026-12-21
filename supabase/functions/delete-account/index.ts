import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Configure as variáveis seguras da Edge Function no Supabase." }, 500);
  }

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "Autenticação necessária." }, 401);

  const verifier = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: authData, error: authError } = await verifier.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Sessão inválida ou expirada." }, 401);

  const userId = authData.user.id;
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // Apaga primeiro as campanhas em que a pessoa é anfitriã. Os dados dependentes
    // são removidos explicitamente antes da campanha para não deixar órfãos.
    const { data: ownedCampaigns, error: campaignsError } = await admin
      .from("campaigns").select("id").eq("created_by", userId);
    if (campaignsError) throw campaignsError;
    const campaignIds = (ownedCampaigns || []).map((row: { id: string }) => row.id);

    const campaignTables = [
      "bpa_campaign_prompt_responses_v21",
      "bpa_campaign_prompts_v21",
      "bpa_campaign_combat_events_v15",
      "bpa_campaign_combats_v15",
      "bpa_campaign_exploration_events_v14",
      "bpa_campaign_exploration_v14",
      "bpa_campaign_narrative_events_v13",
      "bpa_campaign_quest_events_v18",
      "bpa_campaign_quest_rewards_v18",
      "bpa_campaign_quests_v18",
      "bpa_campaign_session_events_v19",
      "bpa_campaign_session_members_v19",
      "bpa_campaign_sessions_v19",
      "bpa_story_votes_v13",
      "bpa_campaign_backups_v20",
    ];
    for (const campaignId of campaignIds) {
      for (const table of campaignTables) {
        const { error } = await admin.from(table).delete().eq("campaign_id", campaignId);
        if (error && !/does not exist|schema cache/i.test(error.message)) throw error;
      }
    }

    // Remove as associações do usuário tanto nas campanhas próprias quanto nas alheias.
    const { error: memberDeleteError } = await admin
      .from("campaign_members").delete().eq("user_id", userId);
    if (memberDeleteError) throw memberDeleteError;

    if (campaignIds.length) {
      const { error: ownedDeleteError } = await admin.from("campaigns").delete().in("id", campaignIds);
      if (ownedDeleteError) throw ownedDeleteError;
    }

    // Remove primeiro os registros de presença em sessões de campanhas de terceiros,
    // pois essa tabela usa FK restritiva para a ficha do personagem.
    const { error: sessionMemberDeleteError } = await admin
      .from("bpa_campaign_session_members_v19").delete().eq("user_id", userId);
    if (sessionMemberDeleteError) throw sessionMemberDeleteError;

    // Apaga personagens, fichas, progressão e inventário ligados à conta.
    const { error: characterDeleteError } = await admin.from("characters").delete().eq("owner_id", userId);
    if (characterDeleteError) throw characterDeleteError;

    // Remove as imagens privadas do proprietário no bucket público das classes.
    const bucket = "bpa-class-art-v21";
    const { data: classFolders, error: folderError } = await admin.storage.from(bucket).list(userId, { limit: 1000 });
    if (folderError && !/not found|does not exist/i.test(folderError.message)) throw folderError;
    for (const folder of classFolders || []) {
      const folderPath = `${userId}/${folder.name}`;
      const { data: files, error: filesError } = await admin.storage.from(bucket).list(folderPath, { limit: 1000 });
      if (filesError) throw filesError;
      const paths = (files || []).filter((file) => file.name).map((file) => `${folderPath}/${file.name}`);
      if (paths.length) {
        const { error: removeError } = await admin.storage.from(bucket).remove(paths);
        if (removeError) throw removeError;
      }
    }

    const { error: userDeleteError } = await admin.auth.admin.deleteUser(userId);
    if (userDeleteError) throw userDeleteError;

    return json({ success: true, deleted: { campaigns: campaignIds.length, account: userId } });
  } catch (error) {
    console.error("delete-account failed", error);
    return json({ error: error instanceof Error ? error.message : "Não foi possível concluir a exclusão da conta." }, 500);
  }
});
