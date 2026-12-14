// lsi-scan: Bioflora Local Intelligence — varreduras em grade no Google Maps.
//   POST { acao: 'saldo' }                                  -> saldo da conta (grátis)
//   POST { acao: 'estimar' | 'rodar', area_id? , config?, keyword_ids?, keywords?, modo, dispositivo }
//        config (sem área): { centro:{lat,lng}, n, d_km, zoom, profundidade }
//        modo: 'standard' (fila, mais barato) | 'live' (na hora)
//   POST { acao: 'processar' }                              -> busca na fila o que já ficou pronto
// Só a chefia logada pode chamar. Credenciais só em secrets: DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD.
// (cópia da função publicada; o deploy é feito pelo MCP do Supabase, verify_jwt ligado)

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const DFS_LOGIN = Deno.env.get('DATAFORSEO_LOGIN') ?? '';
const DFS_PASS = Deno.env.get('DATAFORSEO_PASSWORD') ?? '';
const DFS = 'https://api.dataforseo.com/v3';
const AUTH_DFS = () => 'Basic ' + btoa(`${DFS_LOGIN}:${DFS_PASS}`);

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

async function rest(path: string, method = 'GET', body?: unknown, prefer = 'return=representation') {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json', Prefer: prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}

// executa no máximo `lim` tarefas ao mesmo tempo
async function emLotes<T>(itens: T[], lim: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(lim, itens.length) }, async () => { while (i < itens.length) await fn(itens[i++]); }));
}

// ---------- grade ----------
function grade(lat: number, lng: number, n: number, d: number) {
  const pts = [], meio = (n - 1) / 2;
  const dLat = d / 111.32, dLng = d / (111.32 * Math.cos(lat * Math.PI / 180));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
    pts.push({ i, j, lat: +(lat + (meio - i) * dLat).toFixed(6), lng: +(lng + (j - meio) * dLng).toFixed(6) });
  return pts;
}
const chave = (lat: number, lng: number) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

// ---------- adaptador do fornecedor (trocar a DataForSEO = trocar só este bloco) ----------
type Item = { posicao: number; place_id: string | null; cid: string | null; nome: string; nota: number | null; avaliacoes: number | null; categoria: string | null; endereco: string | null; lat: number | null; lng: number | null };
type Resposta = { estado: 'ok' | 'falha' | 'na_fila'; itens: Item[]; custo: number; http: number; erro?: string; cru: unknown };
type Consulta = { lat: number; lng: number; zoom: number; keyword: string; profundidade: number; dispositivo: string };

function corpoTarefa(q: Consulta, tag?: string) {
  const o: any = { keyword: q.keyword, location_coordinate: `${q.lat},${q.lng},${q.zoom}z`, language_code: 'pt', depth: q.profundidade };
  if (q.dispositivo === 'mobile') o.device = 'mobile';
  if (tag) o.tag = tag;
  return o;
}
function lerTarefa(t: any, http: number): Resposta {
  const custo = Number(t?.cost ?? 0) || 0;
  const msg = String(t?.status_message ?? '');
  if (t && /no search results/i.test(msg)) return { estado: 'ok', itens: [], custo, http, cru: { status_message: msg } };   // ninguém aparece: ponto válido
  if (t && (t.status_code === 40601 || t.status_code === 40602 || /in queue|handed/i.test(msg))) return { estado: 'na_fila', itens: [], custo, http, cru: null };
  if (!t || t.status_code !== 20000) return { estado: 'falha', itens: [], custo, http, erro: msg || `HTTP ${http}`, cru: t ?? null };
  const itens: Item[] = (t.result?.[0]?.items ?? []).filter((x: any) => x?.type === 'maps_search').map((x: any) => ({
    posicao: Number(x.rank_group ?? x.rank_absolute),
    place_id: x.place_id ?? null, cid: x.cid != null ? String(x.cid) : null,
    nome: x.title ?? '', nota: x.rating?.value ?? null, avaliacoes: x.rating?.votes_count ?? null,
    categoria: x.category ?? null, endereco: x.address ?? null, lat: x.latitude ?? null, lng: x.longitude ?? null,
  }));
  return { estado: 'ok', itens, custo, http, cru: { result: t.result } };
}
const DataForSEO = {
  async aoVivo(q: Consulta): Promise<Resposta> {
    const r = await fetch(`${DFS}/serp/google/maps/live/advanced`, { method: 'POST', headers: { Authorization: AUTH_DFS(), 'Content-Type': 'application/json' }, body: JSON.stringify([corpoTarefa(q)]) });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) return { estado: 'falha', itens: [], custo: 0, http: r.status, erro: j?.status_message ?? `HTTP ${r.status}`, cru: j };
    return lerTarefa(j?.tasks?.[0], r.status);
  },
  // envia até 100 por chamada; devolve {tag -> {id, custo, erro}}
  async enviarFila(lista: { q: Consulta; tag: string }[]) {
    const out: Record<string, { id?: string; custo: number; erro?: string }> = {};
    for (let i = 0; i < lista.length; i += 100) {
      const parte = lista.slice(i, i + 100);
      const r = await fetch(`${DFS}/serp/google/maps/task_post`, { method: 'POST', headers: { Authorization: AUTH_DFS(), 'Content-Type': 'application/json' }, body: JSON.stringify(parte.map(x => corpoTarefa(x.q, x.tag))) });
      const j: any = await r.json().catch(() => ({}));
      const tarefas = j?.tasks ?? [];
      parte.forEach((x, k) => {
        const t = tarefas.find((tt: any) => tt?.data?.tag === x.tag) ?? tarefas[k];
        if (r.ok && t && t.status_code === 20100) out[x.tag] = { id: t.id, custo: Number(t.cost ?? 0) || 0 };
        else out[x.tag] = { custo: Number(t?.cost ?? 0) || 0, erro: t?.status_message ?? j?.status_message ?? `HTTP ${r.status}` };
      });
    }
    return out;
  },
  async coletar(id: string): Promise<Resposta> {
    const r = await fetch(`${DFS}/serp/google/maps/task_get/advanced/${encodeURIComponent(id)}`, { headers: { Authorization: AUTH_DFS() } });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) return { estado: r.status >= 500 ? 'na_fila' : 'falha', itens: [], custo: 0, http: r.status, erro: `HTTP ${r.status}`, cru: null };
    const res = lerTarefa(j?.tasks?.[0], r.status);
    res.custo = 0;   // a cobrança acontece no envio, não na coleta
    return res;
  },
};

// ---------- gravação ----------
async function consumoDoMes(): Promise<number> {
  const ini = new Date(); ini.setUTCDate(1); ini.setUTCHours(0, 0, 0, 0);
  const rows = await rest(`lsi_api_usage?select=custo&criado_em=gte.${ini.toISOString()}`);
  return (rows ?? []).reduce((s: number, x: any) => s + Number(x.custo || 0), 0);
}
async function negocioId(it: Item): Promise<string> {
  const dados = { nome: it.nome, categoria: it.categoria, endereco: it.endereco, lat: it.lat, lng: it.lng, cid: it.cid, visto_ultimo: new Date().toISOString() };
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
async function gravarPonto(pid: string, resp: Resposta, tentativas: number) {
  if (resp.estado !== 'ok') {
    await rest(`lsi_scan_points?id=eq.${pid}`, 'PATCH', { status: 'falha', tentativas, erro: resp.erro ?? 'falha', resposta: resp.cru ?? null }, 'return=minimal');
    return false;
  }
  const linhas = [];
  for (const it of resp.itens) {
    if (!isFinite(it.posicao)) continue;
    linhas.push({ point_id: pid, posicao: it.posicao, business_id: await negocioId(it), nota: it.nota, avaliacoes: it.avaliacoes, categoria: it.categoria });
  }
  if (linhas.length) await rest('lsi_point_results?on_conflict=point_id,posicao', 'POST', linhas, 'resolution=ignore-duplicates,return=minimal');
  await rest(`lsi_scan_points?id=eq.${pid}`, 'PATCH', { status: 'ok', tentativas, coletado_em: new Date().toISOString(), resposta: resp.cru }, 'return=minimal');
  return true;
}
async function fecharVarreduras(ids: string[]) {
  for (const id of [...new Set(ids)]) {
    const pts = await rest(`lsi_scan_points?scan_id=eq.${id}&select=status`);
    if (pts.some((p: any) => p.status === 'pendente' || p.status === 'enviado')) continue;
    const falhas = pts.filter((p: any) => p.status === 'falha').length;
    const uso = await rest(`lsi_api_usage?scan_id=eq.${id}&select=custo`);
    const custo = uso.reduce((s: number, x: any) => s + Number(x.custo || 0), 0);
    await rest(`lsi_scans?id=eq.${id}`, 'PATCH', { status: falhas === 0 ? 'concluida' : falhas === pts.length ? 'falhou' : 'parcial', custo_real: +custo.toFixed(6), concluida_em: new Date().toISOString() }, 'return=minimal');
  }
}

// ---------- montar o pedido (área ou configuração avulsa + palavras) ----------
async function montar(c: any, empId: string) {
  let cfg: any, area: any = null;
  if (c.area_id) {
    [area] = await rest(`lsi_areas?id=eq.${encodeURIComponent(c.area_id)}&select=*`);
    if (!area) throw new Error('área não encontrada');
    cfg = { centro: { lat: area.centro_lat, lng: area.centro_lng }, n: area.n, d_km: Number(area.d_km), zoom: area.zoom, profundidade: area.profundidade };
  } else cfg = { centro: { lat: Number(c?.config?.centro?.lat), lng: Number(c?.config?.centro?.lng) }, n: Number(c?.config?.n), d_km: Number(c?.config?.d_km), zoom: Number(c?.config?.zoom ?? 13), profundidade: Number(c?.config?.profundidade ?? 20) };
  const { centro, n, d_km, zoom, profundidade } = cfg;
  if (!isFinite(centro.lat) || !isFinite(centro.lng) || ![3, 5, 7, 9, 11, 13].includes(n) || !(d_km > 0 && d_km <= 50) || !(zoom >= 11 && zoom <= 15) || !(profundidade >= 10 && profundidade <= 100))
    throw new Error('configuração da grade inválida (N 3 a 13, ímpar; zoom 11 a 15; profundidade 10 a 100)');
  let kws: { id: string | null; texto: string }[] = [];
  if (Array.isArray(c.keyword_ids) && c.keyword_ids.length) {
    const ids = c.keyword_ids.map((x: string) => `"${String(x).replace(/"/g, '')}"`).join(',');
    kws = (await rest(`lsi_keywords?id=in.(${ids})&company_id=eq.${empId}&select=id,texto`)).map((k: any) => ({ id: k.id, texto: k.texto }));
  }
  for (const t of (c.keywords ?? [])) { const s = String(t).trim(); if (s && !kws.some(k => k.texto === s)) kws.push({ id: null, texto: s }); }
  if (!kws.length) throw new Error('escolha ao menos uma palavra-chave');
  const modo = c.modo === 'live' ? 'live' : 'standard';
  const dispositivo = c.dispositivo === 'mobile' ? 'mobile' : 'desktop';
  const pts = grade(centro.lat, centro.lng, n, d_km);
  // deduplicação: pontos já coletados hoje com a mesma palavra e configuração
  const reuso: Record<string, Record<string, string>> = {};
  let reaproveitados = 0;
  for (const k of kws) {
    const ja = await rest('rpc/lsi_pontos_do_dia', 'POST', { p_keyword: k.texto, p_zoom: zoom, p_prof: profundidade, p_disp: dispositivo, p_provider: 'dataforseo' });
    const m: Record<string, string> = {}; (ja ?? []).forEach((x: any) => { m[chave(x.lat, x.lng)] = x.point_id; });
    reuso[k.texto] = m;
    reaproveitados += pts.filter(p => m[chave(p.lat, p.lng)]).length;
  }
  return { cfg, area, kws, modo, dispositivo, pts, reuso, reaproveitados, total: pts.length * kws.length };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'metodo nao permitido' }, 405);
  const uid = await ehChefia(req.headers.get('Authorization') ?? '');
  if (!uid) return json({ erro: 'sem permissao' }, 403);
  let c: any; try { c = await req.json(); } catch { return json({ erro: 'json invalido' }, 400); }
  if ((c?.acao === 'saldo' || c?.acao === 'rodar' || c?.acao === 'processar') && (!DFS_LOGIN || !DFS_PASS)) return json({ erro: 'credenciais da DataForSEO não configuradas nos secrets' }, 409);

  try {
    if (c.acao === 'saldo') {
      const r = await fetch(`${DFS}/appendix/user_data`, { headers: { Authorization: AUTH_DFS() } });
      const j: any = await r.json().catch(() => ({}));
      const m = j?.tasks?.[0]?.result?.[0]?.money;
      if (!r.ok || !m) return json({ erro: j?.tasks?.[0]?.status_message ?? `HTTP ${r.status}` }, 502);
      return json({ saldo: Number(m.balance), gasto_total: Number(m.total ?? 0) });
    }

    // ---------- coletar o que ficou pronto na fila ----------
    if (c.acao === 'processar') {
      const pend = await rest(`lsi_scan_points?status=eq.enviado&select=id,scan_id,provider_task_id,enviado_em,tentativas&order=enviado_em.asc&limit=80`);
      const tocadas: string[] = []; let prontos = 0;
      await emLotes(pend, 10, async (p: any) => {
        if (Date.now() - new Date(p.enviado_em).getTime() > 24 * 3600e3) {
          await gravarPonto(p.id, { estado: 'falha', itens: [], custo: 0, http: 0, erro: 'tempo esgotado na fila (24 h)', cru: null }, p.tentativas); tocadas.push(p.scan_id); return;
        }
        const resp = await DataForSEO.coletar(p.provider_task_id);
        if (resp.estado === 'na_fila') return;
        await gravarPonto(p.id, resp, p.tentativas); prontos++; tocadas.push(p.scan_id);
      });
      await fecharVarreduras(tocadas);
      const resta = await rest(`lsi_scan_points?status=eq.enviado&select=id`);
      return json({ coletados: prontos, na_fila: resta.length });
    }

    const [emp] = await rest('lsi_companies?nome=eq.Bioflora&select=id');
    const [st] = await rest(`lsi_settings?company_id=eq.${emp.id}&select=*`);
    let m: Awaited<ReturnType<typeof montar>>;
    try { m = await montar(c, emp.id); } catch (e) { return json({ erro: String((e as Error).message ?? e) }, 400); }
    const unit = Number(st?.preco_unitario?.dataforseo?.[m.modo] ?? (m.modo === 'live' ? 0.002 : 0.0006));
    const novas = m.total - m.reaproveitados;
    const estimado = +(novas * unit).toFixed(4);
    const gasto = await consumoDoMes(), limite = Number(st?.limite_mensal_usd ?? 0);
    const resumo = {
      pontos: m.pts, palavras: m.kws.map(k => k.texto), buscas: m.total, reaproveitados: m.reaproveitados, novas,
      modo: m.modo, dispositivo: m.dispositivo, custo_unitario: unit, custo_estimado: estimado,
      extensao_km: (m.cfg.n - 1) * m.cfg.d_km, raio_km: (m.cfg.n - 1) * m.cfg.d_km / 2,
      consumo_mes: +gasto.toFixed(4), limite_mensal: limite, cabe: gasto + estimado <= limite,
      limite_ao_vivo: m.modo === 'live' && novas > 100,
    };
    if (c.acao === 'estimar') return json(resumo);
    if (c.acao !== 'rodar') return json({ erro: 'acao invalida' }, 400);
    if (!resumo.cabe) return json({ erro: `passaria do limite mensal (US$ ${limite})`, ...resumo }, 409);
    if (resumo.limite_ao_vivo) return json({ erro: 'no modo ao vivo o máximo é 100 buscas por vez — use a fila (Standard)', ...resumo }, 409);

    const lote = crypto.randomUUID();
    const scansCriadas: string[] = [];
    const paraVivo: { pid: string; scan: string; q: Consulta }[] = [];
    const paraFila: { pid: string; scan: string; q: Consulta }[] = [];
    for (const k of m.kws) {
      const config = { ...m.cfg, raio_km: resumo.raio_km, keyword: k.texto, provider: 'dataforseo', modo: m.modo, idioma: 'pt', dispositivo: m.dispositivo, area_nome: m.area?.nome ?? null };
      const hash = [m.cfg.centro.lat.toFixed(5), m.cfg.centro.lng.toFixed(5), m.cfg.n, m.cfg.d_km, m.cfg.profundidade, m.cfg.zoom, 'dataforseo', 'pt', m.dispositivo].join('|');
      const [scan] = await rest('lsi_scans?select=id', 'POST', { company_id: emp.id, provider: 'dataforseo', modo: m.modo, status: m.modo === 'live' ? 'processando' : 'na_fila', config, config_hash: hash, custo_estimado: +((m.pts.length - m.pts.filter(p => m.reuso[k.texto][chave(p.lat, p.lng)]).length) * unit).toFixed(4), criado_por: uid, area_id: m.area?.id ?? null, keyword_id: k.id, lote_id: lote });
      scansCriadas.push(scan.id);
      const pontos = await rest('lsi_scan_points?select=id,i,j,lat,lng', 'POST', m.pts.map(p => {
        const orig = m.reuso[k.texto][chave(p.lat, p.lng)];
        return { scan_id: scan.id, ...p, status: orig ? 'ok' : 'pendente', reaproveitado_de: orig ?? null, coletado_em: orig ? new Date().toISOString() : null };
      }));
      for (const p of pontos) {
        const orig = m.reuso[k.texto][chave(p.lat, p.lng)];
        if (orig) {   // copia o resultado já pago hoje
          const rs = await rest(`lsi_point_results?point_id=eq.${orig}&select=posicao,business_id,nota,avaliacoes,categoria`);
          if (rs.length) await rest('lsi_point_results', 'POST', rs.map((r: any) => ({ ...r, point_id: p.id })), 'return=minimal');
          continue;
        }
        const q = { lat: p.lat, lng: p.lng, zoom: m.cfg.zoom, keyword: k.texto, profundidade: m.cfg.profundidade, dispositivo: m.dispositivo };
        (m.modo === 'live' ? paraVivo : paraFila).push({ pid: p.id, scan: scan.id, q });
      }
    }

    if (m.modo === 'live') {
      await emLotes(paraVivo, 10, async (x) => {
        let resp: Resposta | null = null, tent = 0;
        while (tent < 2) {
          tent++;
          try { resp = await DataForSEO.aoVivo(x.q); } catch (e) { resp = { estado: 'falha', itens: [], custo: 0, http: 0, erro: String(e), cru: null }; }
          await rest('lsi_api_usage', 'POST', { provider: 'dataforseo', modo: 'live', scan_id: x.scan, point_id: x.pid, custo: resp.custo, status_http: resp.http }, 'return=minimal');
          if (resp.estado === 'ok' || (resp.http !== 0 && resp.http < 500)) break;   // só repete erro de rede/servidor
        }
        await gravarPonto(x.pid, resp!, tent);
      });
    } else if (paraFila.length) {
      const env = await DataForSEO.enviarFila(paraFila.map(x => ({ q: x.q, tag: x.pid })));
      await emLotes(paraFila, 10, async (x) => {
        const e = env[x.pid];
        await rest('lsi_api_usage', 'POST', { provider: 'dataforseo', modo: 'standard', scan_id: x.scan, point_id: x.pid, custo: e?.custo ?? 0, status_http: e?.id ? 200 : 0 }, 'return=minimal');
        if (e?.id) await rest(`lsi_scan_points?id=eq.${x.pid}`, 'PATCH', { status: 'enviado', provider_task_id: e.id, enviado_em: new Date().toISOString(), tentativas: 1 }, 'return=minimal');
        else await gravarPonto(x.pid, { estado: 'falha', itens: [], custo: 0, http: 0, erro: e?.erro ?? 'não enviado', cru: null }, 1);
      });
    }
    await fecharVarreduras(scansCriadas);
    const sc = await rest(`lsi_scans?lote_id=eq.${lote}&select=id,status,custo_real`);
    return json({ lote_id: lote, varreduras: sc, modo: m.modo, custo_estimado: estimado, reaproveitados: m.reaproveitados });
  } catch (e) {
    return json({ erro: String((e as Error).message ?? e) }, 500);
  }
});
