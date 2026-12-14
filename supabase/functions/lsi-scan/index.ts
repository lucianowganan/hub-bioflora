// lsi-scan: Bioflora Local Intelligence — varredura em grade no Google Maps (prova de conceito).
//   POST { acao: 'estimar' | 'rodar', centro: {lat,lng}, n, d_km, keyword, profundidade?, zoom? }
//   'estimar' não chama a API paga: devolve pontos, custo estimado e consumo do mês.
//   'rodar' confere o limite mensal, chama a DataForSEO (modo live) ponto a ponto e grava tudo.
// Só a chefia logada pode chamar. Credenciais só em secrets: DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD.
// (cópia da função publicada; o deploy é feito pelo MCP do Supabase, verify_jwt ligado)

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DFS_LOGIN = Deno.env.get('DATAFORSEO_LOGIN') ?? '';
const DFS_PASS = Deno.env.get('DATAFORSEO_PASSWORD') ?? '';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function ehChefia(auth: string): Promise<string | null> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_chefia`, { method: 'POST', headers: { apikey: ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok || (await r.json()) !== true) return null;
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON_KEY, Authorization: auth } });
  return u.ok ? ((await u.json())?.id ?? null) : null;
}

// REST com service role (grava pontos, resultados e consumo — o frontend não pode)
async function rest(path: string, method = 'GET', body?: unknown, prefer = 'return=representation') {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}

// ---------- grade ----------
function grade(lat: number, lng: number, n: number, d: number) {
  const pts = [], meio = (n - 1) / 2;
  const dLat = d / 111.32, dLng = d / (111.32 * Math.cos(lat * Math.PI / 180));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
    pts.push({ i, j, lat: +(lat + (meio - i) * dLat).toFixed(6), lng: +(lng + (j - meio) * dLng).toFixed(6) });
  return pts;
}

// ---------- adaptador do fornecedor (trocar a DataForSEO = trocar só este bloco) ----------
type Item = { posicao: number; place_id: string | null; cid: string | null; nome: string; nota: number | null; avaliacoes: number | null; categoria: string | null; endereco: string | null; lat: number | null; lng: number | null };
type Resposta = { ok: boolean; itens: Item[]; custo: number; http: number; erro?: string; cru: unknown };
const DataForSEO = {
  nome: 'dataforseo',
  async buscarAoVivo(q: { lat: number; lng: number; zoom: number; keyword: string; profundidade: number }): Promise<Resposta> {
    const r = await fetch('https://api.dataforseo.com/v3/serp/google/maps/live/advanced', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(`${DFS_LOGIN}:${DFS_PASS}`), 'Content-Type': 'application/json' },
      body: JSON.stringify([{ keyword: q.keyword, location_coordinate: `${q.lat},${q.lng},${q.zoom}z`, language_code: 'pt', depth: q.profundidade }]),
    });
    const j: any = await r.json().catch(() => ({}));
    const t = j?.tasks?.[0];
    const custo = Number(t?.cost ?? 0) || 0;
    // "No Search Results": resposta válida (ninguém aparece nesse ponto) — não é falha nem deve ser repetida
    if (r.ok && t && /no search results/i.test(String(t.status_message ?? ''))) return { ok: true, itens: [], custo, http: r.status, cru: { cost: t.cost, status_message: t.status_message } };
    if (!r.ok || !t || t.status_code !== 20000) return { ok: false, itens: [], custo, http: r.status, erro: t?.status_message ?? j?.status_message ?? `HTTP ${r.status}`, cru: j };
    const itens: Item[] = (t.result?.[0]?.items ?? []).filter((x: any) => x?.type === 'maps_search').map((x: any) => ({
      posicao: Number(x.rank_group ?? x.rank_absolute),
      place_id: x.place_id ?? null, cid: x.cid != null ? String(x.cid) : null,
      nome: x.title ?? '', nota: x.rating?.value ?? null, avaliacoes: x.rating?.votes_count ?? null,
      categoria: x.category ?? null, endereco: x.address ?? null, lat: x.latitude ?? null, lng: x.longitude ?? null,
    }));
    return { ok: true, itens, custo, http: r.status, cru: { cost: t.cost, result: t.result } };
  },
};

async function consumoDoMes(): Promise<number> {
  const ini = new Date(); ini.setUTCDate(1); ini.setUTCHours(0, 0, 0, 0);
  const rows = await rest(`lsi_api_usage?select=custo&criado_em=gte.${ini.toISOString()}`);
  return (rows ?? []).reduce((s: number, x: any) => s + Number(x.custo || 0), 0);
}

async function negocioId(it: Item): Promise<string> {
  const agora = new Date().toISOString();
  const dados = { nome: it.nome, categoria: it.categoria, endereco: it.endereco, lat: it.lat, lng: it.lng, cid: it.cid, visto_ultimo: agora };
  if (it.place_id) {
    const r = await rest('lsi_businesses?on_conflict=place_id&select=id', 'POST', { place_id: it.place_id, ...dados }, 'resolution=merge-duplicates,return=representation');
    return r[0].id;
  }
  if (it.cid) {   // sem place_id: chave secundária cid (nunca casa por nome)
    const ex = await rest(`lsi_businesses?cid=eq.${encodeURIComponent(it.cid)}&place_id=is.null&select=id`);
    if (ex?.length) { await rest(`lsi_businesses?id=eq.${ex[0].id}`, 'PATCH', dados, 'return=minimal'); return ex[0].id; }
  }
  const r = await rest('lsi_businesses?select=id', 'POST', { place_id: null, ...dados });
  return r[0].id;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'metodo nao permitido' }, 405);
  const uid = await ehChefia(req.headers.get('Authorization') ?? '');
  if (!uid) return json({ erro: 'sem permissao' }, 403);

  let c: any; try { c = await req.json(); } catch { return json({ erro: 'json invalido' }, 400); }
  if (c?.acao === 'saldo') {   // consulta gratuita: saldo da conta na DataForSEO
    if (!DFS_LOGIN || !DFS_PASS) return json({ erro: 'credenciais não configuradas' }, 409);
    const r = await fetch('https://api.dataforseo.com/v3/appendix/user_data', { headers: { Authorization: 'Basic ' + btoa(`${DFS_LOGIN}:${DFS_PASS}`) } });
    const j: any = await r.json().catch(() => ({}));
    const m = j?.tasks?.[0]?.result?.[0]?.money;
    if (!r.ok || !m) return json({ erro: j?.tasks?.[0]?.status_message ?? `HTTP ${r.status}` }, 502);
    return json({ saldo: Number(m.balance), gasto_total: Number(m.total ?? 0) });
  }
  const lat = Number(c?.centro?.lat), lng = Number(c?.centro?.lng), n = Number(c?.n), d = Number(c?.d_km);
  const keyword = String(c?.keyword ?? '').trim(), profundidade = Number(c?.profundidade ?? 20), zoom = Number(c?.zoom ?? 15);
  if (!isFinite(lat) || !isFinite(lng) || ![3, 5, 7].includes(n) || !(d > 0 && d <= 20) || !keyword || !(profundidade >= 1 && profundidade <= 100) || !(zoom >= 3 && zoom <= 21))
    return json({ erro: 'parametros invalidos (prova de conceito: N 3, 5 ou 7; d até 20 km; profundidade até 100)' }, 400);

  const [emp] = await rest('lsi_companies?nome=eq.Bioflora&select=id');
  const [cfg] = await rest(`lsi_settings?company_id=eq.${emp.id}&select=*`);
  const unit = Number(cfg?.preco_unitario?.dataforseo?.live ?? 0.002);
  const pts = grade(lat, lng, n, d);
  const estimado = +(pts.length * unit).toFixed(4);
  const gasto = await consumoDoMes(), limite = Number(cfg?.limite_mensal_usd ?? 0);
  const resumo = { pontos: pts, buscas: pts.length, custo_unitario: unit, custo_estimado: estimado, extensao_km: (n - 1) * d, raio_km: (n - 1) * d / 2, consumo_mes: +gasto.toFixed(4), limite_mensal: limite, cabe: gasto + estimado <= limite };
  if (c.acao === 'estimar') return json(resumo);
  if (c.acao !== 'rodar') return json({ erro: 'acao invalida' }, 400);
  if (!resumo.cabe) return json({ erro: `passaria do limite mensal (US$ ${limite})`, ...resumo }, 409);
  if (!DFS_LOGIN || !DFS_PASS) return json({ erro: 'credenciais da DataForSEO não configuradas nos secrets' }, 409);

  const config = { centro: { lat, lng }, n, d_km: d, raio_km: resumo.raio_km, profundidade, keyword, provider: 'dataforseo', modo: 'live', zoom, idioma: 'pt', dispositivo: 'desktop' };
  const hash = [lat.toFixed(5), lng.toFixed(5), n, d, profundidade, zoom, 'dataforseo', 'pt', 'desktop'].join('|');
  const [scan] = await rest('lsi_scans?select=id', 'POST', { company_id: emp.id, provider: 'dataforseo', modo: 'live', config, config_hash: hash, custo_estimado: estimado, criado_por: uid });
  const pontos = await rest('lsi_scan_points?select=id,i,j,lat,lng', 'POST', pts.map(p => ({ scan_id: scan.id, ...p })));

  let custoReal = 0, falhas = 0;
  await Promise.all(pontos.map(async (p: any) => {
    let resp: Resposta | null = null, tent = 0;
    while (tent < 2) {   // até 2 tentativas por ponto
      tent++;
      try { resp = await DataForSEO.buscarAoVivo({ lat: p.lat, lng: p.lng, zoom, keyword, profundidade }); }
      catch (e) { resp = { ok: false, itens: [], custo: 0, http: 0, erro: String(e), cru: null }; }
      await rest('lsi_api_usage', 'POST', { provider: 'dataforseo', modo: 'live', scan_id: scan.id, point_id: p.id, custo: resp.custo, status_http: resp.http }, 'return=minimal');
      custoReal += resp.custo;
      if (resp.ok) break;
      if (resp.http !== 0 && resp.http < 500) break;   // erro da própria consulta (parâmetro, conta): repetir só gastaria de novo
    }
    if (!resp || !resp.ok) {
      falhas++;
      await rest(`lsi_scan_points?id=eq.${p.id}`, 'PATCH', { status: 'falha', tentativas: tent, erro: resp?.erro ?? 'falha', resposta: resp?.cru ?? null }, 'return=minimal');
      return;
    }
    const linhas = [];
    for (const it of resp.itens) {
      if (!isFinite(it.posicao)) continue;
      linhas.push({ point_id: p.id, posicao: it.posicao, business_id: await negocioId(it), nota: it.nota, avaliacoes: it.avaliacoes, categoria: it.categoria });
    }
    if (linhas.length) await rest('lsi_point_results?on_conflict=point_id,posicao', 'POST', linhas, 'resolution=ignore-duplicates,return=minimal');
    await rest(`lsi_scan_points?id=eq.${p.id}`, 'PATCH', { status: 'ok', tentativas: tent, coletado_em: new Date().toISOString(), resposta: resp.cru }, 'return=minimal');
  }));

  const status = falhas === 0 ? 'concluida' : falhas === pontos.length ? 'falhou' : 'parcial';
  await rest(`lsi_scans?id=eq.${scan.id}`, 'PATCH', { status, custo_real: +custoReal.toFixed(6), concluida_em: new Date().toISOString() }, 'return=minimal');
  return json({ scan_id: scan.id, status, falhas, custo_estimado: estimado, custo_real: +custoReal.toFixed(6) });
});
