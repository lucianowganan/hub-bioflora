// hub-sidebar.js — Hub Bioflora
// Barra lateral com todos os módulos, igual em toda página do Hub.
// Carregado por um pequeno bootstrapper em cada página (não por uma
// tag <script src="..."> fixa) — esse bootstrapper busca sempre a
// versão mais nova, com um carimbo de hora na URL, então esse
// arquivo pode ser atualizado à vontade sem precisar mexer em mais
// nada nas outras páginas nem se preocupar com cache do navegador.
// Detecta a página atual pela URL e destaca o ícone correspondente.
// Totalmente auto-contido (CSS + HTML próprios) — não depende de
// nenhuma variável ou classe já existente na página que o inclui.
// Ícones são SVG (não emoji) -- passar o mouse expande a barra e
// mostra o nome de cada módulo ao lado do ícone.

(function(){
  // coletor de uso (Rastreabilidade): carregado em todo módulo que usa a barra lateral
  try{ var rs = document.createElement('script'); rs.src = 'rastreio.js?t=' + Date.now(); document.head.appendChild(rs); }catch(e){}
  const SUPABASE_URL = 'https://gbbjpltqmbhlfluqhrmg.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdiYmpwbHRxbWJobGZsdXFocm1nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMzNDY3ODAsImV4cCI6MjA5ODkyMjc4MH0.Gi3iw6IMyJ_6wrOG3WOcHPTW5Mo1IROTH3x_2qTyzrA';

  // Ícones em SVG (linha, estilo minimalista), 24x24, currentColor.
  const ICONES = {
    home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-6h4v6"/>',
    kanban: '<rect x="4" y="4" width="4.5" height="16" rx="1"/><rect x="9.75" y="4" width="4.5" height="10" rx="1"/><rect x="15.5" y="4" width="4.5" height="13" rx="1"/>',
    calendario: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17"/><path d="M8 3v3.2M16 3v3.2"/><path d="M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2"/>',
    pessoas: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2"/><circle cx="17" cy="9" r="2.3"/><path d="M15.2 14.5c2.6.2 4.6 2.2 4.8 5"/>',
    estetoscopio: '<path d="M6 4v6a4 4 0 0 0 8 0V4"/><path d="M6 4H4.5M14 4h1.5"/><path d="M10 14v2.5a4.5 4.5 0 0 0 9 0V15"/><circle cx="19.3" cy="12.7" r="1.7"/>',
    cartao: '<rect x="3.5" y="6" width="17" height="12.5" rx="2"/><path d="M3.5 10h17"/><path d="M6.5 14.5h4"/>',
    etiqueta: '<path d="M11.5 4H6a2 2 0 0 0-2 2v5.5L13.5 21 21 13.5 11.5 4Z"/><circle cx="8.3" cy="8.3" r="1.4"/>',
    frasco: '<path d="M10 3.5h4"/><path d="M10.5 3.5v5.3L5.8 17a2.5 2.5 0 0 0 2.2 3.7h8a2.5 2.5 0 0 0 2.2-3.7l-4.7-8.2V3.5"/><path d="M8 15h8"/>',
    prancheta: '<rect x="5" y="4.5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="3" rx="1"/><path d="M8.5 11h7M8.5 14.5h7M8.5 18h4.5"/>',
    reciclar: '<path d="M9.5 4.5 6.7 9.2m0 0 3 1.7m-3-1.7-1 3.3"/><path d="M14.5 4.5h3.4a2 2 0 0 1 1.7 1L21.5 9"/><path d="M17.5 19.5h-3.9m0 0 1.9-3m-1.9 3 1.9 3"/><path d="M5.8 15.3l-1.7 3a2 2 0 0 0 0 2l1.9 3.2"/><path d="M18.2 15.3l1.7 3-1.5 2.6"/>',
    lapis: '<path d="M4 20l1-4.2L15.5 5.3a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19 4 20Z"/><path d="M13.7 7.1l3.2 3.2"/>',
    grafico: '<path d="M4.5 20V10M11 20V4M17.5 20v-7"/><path d="M3.5 20.5h17.5"/>',
    puzzle: '<path d="M9 4.5h3.3a1.6 1.6 0 0 1 1.6 1.9 1.6 1.6 0 0 0 1.9 1.9h1.7a1.5 1.5 0 0 1 1.5 1.5V13a1.6 1.6 0 0 0-1.9-1.6 1.6 1.6 0 0 0 0 3.2A1.6 1.6 0 0 1 19 16.2v2.3a1.5 1.5 0 0 1-1.5 1.5h-2.3a1.6 1.6 0 0 0 1.6-1.9 1.6 1.6 0 0 0-3.2 0 1.6 1.6 0 0 0 1.6 1.9H5.5A1.5 1.5 0 0 1 4 18.5v-2.3a1.6 1.6 0 0 1 1.9-1.6 1.6 1.6 0 0 0 0-3.2A1.6 1.6 0 0 1 4 9.8V7.5A1.5 1.5 0 0 1 5.5 6h2.3A1.6 1.6 0 0 1 9 4.5Z"/>',
    tendencia: '<path d="M4 16.5 9.5 11l3.5 3.5L20 7"/><path d="M15 7h5v5"/>',
    chat: '<path d="M4 5.5h16v10.5H9.2L5 20V16H4V5.5Z"/><path d="M7.5 9h9M7.5 12.3h6"/>',
    instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.2" r="0.9" fill="currentColor"/>',
    robo: '<rect x="5" y="9" width="14" height="10.5" rx="2.5"/><path d="M12 5.5v3.5"/><circle cx="12" cy="4" r="1.2"/><circle cx="9" cy="14" r="1.3"/><circle cx="15" cy="14" r="1.3"/><path d="M3.3 12v4M20.7 12v4"/>',
    vendas: '<path d="M5 5h1.8l1 11.3A2 2 0 0 0 9.8 18h7.4a2 2 0 0 0 2-1.7L20.3 9H7.1"/><circle cx="10" cy="21" r="1.3"/><circle cx="17.5" cy="21" r="1.3"/>',
    blog: '<path d="M6 3.5h8.5L19 8v12.5H6Z"/><path d="M14.5 3.5V8H19"/><path d="M9 12h7M9 15h7M9 18h4"/>',
    email: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4.5 7 12 12.5 19.5 7"/>',
    caixa: '<path d="M3.5 8.5 12 4l8.5 4.5v9L12 22l-8.5-4.5Z"/><path d="M3.5 8.5 12 13l8.5-4.5"/><path d="M12 13v9"/>',
    escudo: '<path d="M12 3.5 5 6v5.5c0 4.7 3 8 7 9 4-1 7-4.3 7-9V6l-7-2.5Z"/>',
    escudoCheck: '<path d="M12 3.5 5 6v5.5c0 4.7 3 8 7 9 4-1 7-4.3 7-9V6l-7-2.5Z"/><path d="M9 12l2 2 4-4"/>',
    chave: '<circle cx="8" cy="15" r="3.3"/><path d="M10.3 12.7 18 5m0 0h-3.2M18 5v3.2M14.7 8.3l2 2"/>',
    sair: '<path d="M9.5 20H5.5a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5.5 4h4"/><path d="M15.5 16.5 20 12l-4.5-4.5"/><path d="M20 12H9.5"/>',
    editar: '<path d="M4 20l1-4.2L15.5 5.3a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19 4 20Z"/><path d="M13.7 7.1l3.2 3.2"/>',
    seta: '<path d="M9 5.5 15.5 12 9 18.5"/>',
    check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
    arrastar: '<circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/>',
  };

  function svg(nomeIcone){
    return `<svg class="hs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONES[nomeIcone]}</svg>`;
  }

  const MODULOS = [
    { href: 'index.html', icone: 'home', label: 'Início', perm: null },
    { href: 'tarefas.html', icone: 'kanban', label: 'Quadro de Tarefas', perm: 'modulo.tarefas' },
    { href: 'calendario-interno.html', icone: 'calendario', label: 'Calendário Interno', perm: 'modulo.calendario_interno' },
    { href: 'escala.html', icone: 'calendario', label: 'Escala da Equipe', perm: 'modulo.calendario_interno' },
    { href: 'rh.html', icone: 'pessoas', label: 'Central de RH', perm: 'modulo.rh' },
    { href: 'visitas-medicas.html', icone: 'estetoscopio', label: 'Visitas de Representantes', perm: 'modulo.visitas' },
    { href: 'cliente-fiel.html', icone: 'cartao', label: 'Cliente Fiel', perm: 'modulo.cliente_fiel' },
    { href: 'rotulos.html', icone: 'etiqueta', label: 'Controle de Rótulos', perm: 'modulo.rotulos' },
    { href: 'producao.html', icone: 'frasco', label: 'Ordem de Produção', perm: 'modulo.producao' },
    { href: 'controle-producao.html', icone: 'prancheta', label: 'Controle de Produção', perm: 'modulo.controle_producao' },
    { href: 'reaproveitamento.html', icone: 'reciclar', label: 'Reaproveitamento', perm: 'modulo.reaproveitamento' },
    { href: 'erros.html', icone: 'lapis', label: 'Registro de Erros', perm: 'modulo.erros' },
    { href: 'inclusoes.html', icone: 'grafico', label: 'Inclusões & Performance', perm: 'modulo.inclusoes' },
    { href: 'calendario-editorial.html', icone: 'calendario', label: 'Calendário Editorial', perm: 'modulo.calendario_editorial' },
    { href: 'formulas-complexas.html', icone: 'puzzle', label: 'Fórmulas Complexas', perm: 'modulo.formulas_complexas' },
    { href: 'meus-erros.html', icone: 'tendencia', label: 'Meus Erros', perm: 'modulo.meus_erros' },
    { href: 'chat.html', icone: 'chat', label: 'Chat Interno', perm: 'modulo.chat' },
    { href: 'wanessia.html', icone: 'robo', label: 'Wanessia', perm: 'modulo.wanessia' },
    { href: 'vendas-yampi.html', icone: 'vendas', label: 'Vendas (Yampi)', perm: 'modulo.vendas' },
    { href: 'email-marketing.html', icone: 'email', label: 'Email Marketing', perm: 'modulo.email_marketing' },
    { href: 'instagram.html', icone: 'instagram', label: 'Instagram', perm: 'modulo.instagram' },
    { href: 'blog.html', icone: 'blog', label: 'Blog', perm: 'modulo.blog' },
    { href: 'pedidos-live.html', icone: 'prancheta', label: 'Pedidos da Live', perm: 'modulo.pedidos_live' },
    { href: 'laminas.html', icone: 'lapis', label: 'Lâminas', perm: 'modulo.laminas' },
    { href: 'lsi.html', icone: 'grafico', label: 'Local Intelligence', perm: 'modulo.lsi' },
    { href: 'respostas.html', icone: 'chat', label: 'Respostas Rápidas', perm: 'modulo.respostas' },
    { href: 'vet-contatos.html', icone: 'prancheta', label: 'Contatos Veterinários', perm: 'modulo.vet' },
    { href: 'embalagens.html', icone: 'caixa', label: 'Controle de Embalagens', perm: 'modulo.embalagens' },
    { href: 'conferencia-formulas.html', icone: 'prancheta', label: 'Conferência de Fórmulas', perm: 'modulo.conferencia' },
    { href: 'admin.html', icone: 'escudo', label: 'Administração', perm: 'modulo.admin' },
    { href: 'cargos.html', icone: 'escudoCheck', label: 'Cargos & Permissões', perm: 'modulo.admin' },
    { href: 'resumo-semanal.html', icone: 'grafico', label: 'Resumo Semanal', perm: 'modulo.resumo' },
    { href: 'rastreabilidade.html', icone: 'grafico', label: 'Rastreabilidade', perm: 'modulo.rastreio' },
  ];

  // Áreas (só para a chefia): a barra mostra as áreas e, ao clicar, abre os módulos de cada uma.
  const AREAS = [
    { id: 'operacao', label: 'Operação', icone: 'frasco', hrefs: ['rotulos.html','producao.html','controle-producao.html','reaproveitamento.html','formulas-complexas.html','conferencia-formulas.html','embalagens.html'] },
    { id: 'qualidade', label: 'Qualidade', icone: 'escudoCheck', hrefs: ['erros.html','inclusoes.html','meus-erros.html'] },
    { id: 'pessoas', label: 'Pessoas', icone: 'pessoas', hrefs: ['tarefas.html','calendario-interno.html','escala.html','rh.html'] },
    { id: 'comercial', label: 'Comercial e marketing', icone: 'vendas', hrefs: ['cliente-fiel.html','pedidos-live.html','laminas.html','respostas.html','lsi.html','vendas-yampi.html','email-marketing.html','instagram.html','calendario-editorial.html','visitas-medicas.html','vet-contatos.html'] },
    { id: 'gestao', label: 'Gestão', icone: 'grafico', hrefs: ['resumo-semanal.html','rastreabilidade.html','wanessia.html','admin.html','cargos.html'] },
  ];
  const FIXOS_TOPO = ['index.html', 'chat.html'];
  window.HUB_AREAS = AREAS; window.HUB_MODULOS = MODULOS;   // a página inicial usa a mesma lista (fonte única)   // continuam soltos, fora das áreas
  let papelGlobal = null, areaAberta = null;

  // Barra de endereço sem ".html" (só visual -- o GitHub Pages serve o mesmo arquivo em /chat e /chat.html)
  try{
    if(/\.html$/.test(location.pathname)){
      history.replaceState(null, '', location.pathname.replace(/index\.html$/, '').replace(/\.html$/, '') + location.search + location.hash);
    }
  }catch(e){}

  function injetarEstilos(){
    const css = `
      body{padding-left:92px !important;}
      .hub-sidebar{position:fixed;left:14px;top:14px;bottom:14px;width:64px;background:linear-gradient(180deg,#B8325A 0%,#8B1A3A 48%,#4A0E20 100%);border-radius:28px;box-shadow:0 8px 28px rgba(74,14,32,.28);
        display:flex;flex-direction:column;align-items:stretch;padding:20px 0;z-index:200;overflow:hidden;
        transition:width .16s ease;}
      .hub-sidebar:hover{width:250px;overflow-y:auto;}
      .hub-sidebar.hs-editando{width:250px !important;overflow-y:auto;}
      .hub-sidebar::-webkit-scrollbar{width:0;}
      .hub-sidebar .hs-mark-row{display:flex;align-items:center;gap:12px;padding:0 13px;margin-bottom:22px;flex-shrink:0;}
      .hub-sidebar .hs-mark{width:38px;height:38px;min-width:38px;display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;}
      .hub-sidebar .hs-mark svg{width:38px;height:36px;display:block;}
      .hub-sidebar .hs-mark-nome{color:#fff;font-family:'Space Grotesk','Maven Pro',sans-serif;font-weight:600;
        font-size:14.5px;white-space:nowrap;opacity:0;transition:opacity .12s;}
      .hub-sidebar:hover .hs-mark-nome{opacity:1;}
      .hub-sidebar nav{display:flex;flex-direction:column;gap:4px;flex:1;}
      .hs-btn{display:flex;align-items:center;gap:14px;height:42px;min-height:42px;border-radius:16px;
        color:rgba(255,255,255,.7);text-decoration:none;cursor:pointer;border:none;background:transparent;
        transition:background .15s,color .15s;position:relative;flex-shrink:0;font-family:'Maven Pro',sans-serif;
        font-size:13px;font-weight:600;width:calc(100% - 16px);margin:0 8px;padding:0 13px;white-space:nowrap;
        box-sizing:border-box;}
      .hs-btn .hs-icon{width:21px;height:21px;min-width:21px;flex-shrink:0;}
      .hs-btn .hs-label{opacity:0;transition:opacity .1s;}
      .hub-sidebar:hover .hs-btn .hs-label{opacity:1;}
      .hs-btn:hover{background:rgba(255,255,255,.1);color:#fff;}
      .hs-btn.active{background:#fff;color:#8B1A3A;}
      .hs-badge{position:absolute;top:2px;left:26px;background:#E84040;color:#fff;font-size:9.5px;font-weight:700;
        min-width:16px;height:16px;border-radius:8px;display:none;align-items:center;justify-content:center;padding:0 3px;
        font-family:'Maven Pro',sans-serif;line-height:1;}
      .hs-badge.show{display:flex;}
      .hs-arrastavel{cursor:grab;}
      .hs-arrastavel:active{cursor:grabbing;}
      .hs-arrastando{opacity:.35;}
      .hs-drag-over{outline:2px dashed rgba(255,255,255,.6);}
      .hub-sidebar .hs-bottom{display:flex;flex-direction:column;gap:4px;flex-shrink:0;}

      /* tablet/celular sem mouse: tocar numa área abre a barra (não existe "passar o mouse") */
      .hub-sidebar.hs-toque{width:250px;overflow-y:auto}
      .hub-sidebar.hs-toque .hs-mark-nome,.hub-sidebar.hs-toque .hs-btn .hs-label{opacity:1}
      .hub-sidebar.hs-toque .hs-area .hs-seta{opacity:.8}
      .hub-sidebar.hs-toque .hs-sub.aberta{display:flex}
      .hs-area{justify-content:flex-start}
      .hs-area .hs-seta{margin-left:auto;width:16px;height:16px;min-width:16px;opacity:0;transition:transform .15s,opacity .1s;}
      .hub-sidebar:hover .hs-area .hs-seta{opacity:.8}
      .hs-area.aberta .hs-seta{transform:rotate(90deg)}
      .hs-area.tem-ativo{background:rgba(255,255,255,.16);color:#fff}
      .hs-sub{display:none;flex-direction:column;gap:2px;margin:0 8px 4px 8px;padding-left:12px;border-left:2px solid rgba(255,255,255,.18);margin-left:22px;width:auto}
      .hub-sidebar:hover .hs-sub.aberta{display:flex}
      .hs-sub .hs-btn{height:36px;min-height:36px;width:100%;margin:0;font-size:12.5px;gap:10px;padding:0 10px;border-radius:12px}
      .hs-sub .hs-btn .hs-icon{width:18px;height:18px;min-width:18px}
      .hs-sub .hs-btn .hs-label{opacity:1}

      @media (max-width:720px){
        body{padding-left:env(safe-area-inset-left,0px) !important;padding-right:env(safe-area-inset-right,0px);padding-bottom:calc(64px + env(safe-area-inset-bottom,0px)) !important;}
        .hub-sidebar{left:0;right:0;top:auto;bottom:0;width:auto !important;height:calc(64px + env(safe-area-inset-bottom,0px));flex-direction:row;border-radius:0;box-shadow:none;background:linear-gradient(90deg,#B8325A 0%,#8B1A3A 50%,#4A0E20 100%);
          padding:0 4px env(safe-area-inset-bottom,0px);overflow-x:auto;overflow-y:hidden;align-items:center;}
        .hub-sidebar .hs-mark-row{display:none;}
        .hub-sidebar nav{flex-direction:row;gap:0;flex:none;}
        .hub-sidebar .hs-bottom{flex-direction:row;gap:0;}
        .hs-btn{width:56px;min-width:56px;height:56px;margin:0;padding:0;flex-direction:column;
          justify-content:center;gap:2px;border-radius:10px;}
        .hs-btn .hs-label{display:none;}
        .hs-badge{left:auto;right:8px;top:6px;}
      }
    `;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
  }

  function paginaAtual(){
    return (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') + '.html';
  }

  let modoEdicaoSidebar = false;
  let ordemPersonalizada = null; // array de hrefs, vindo do banco (ou null se nunca customizou)
  let itemArrastadoHref = null;
  let navRefEl = null;
  let supaRefGlobal = null;
  let userIdRefGlobal = null;
  let minhasPermissoesRefGlobal = null;

  function montarBotao(m){
    const atual = paginaAtual() === m.href;
    const btn = document.createElement('a');
    btn.href = m.href;
    btn.className = 'hs-btn' + (atual ? ' active' : '');
    if(m.perm) btn.dataset.perm = m.perm;
    btn.innerHTML = `${svg(m.icone)}<span class="hs-label">${m.label}</span>${m.href==='chat.html' ? '<span class="hs-badge" id="hsBadgeChat"></span>' : ''}${modoEdicaoSidebar ? svg('arrastar') : ''}`;
    return btn;
  }

  function modulosVisiveisOrdenados(){
    const visiveis = MODULOS.filter(m => !m.perm || !minhasPermissoesRefGlobal || minhasPermissoesRefGlobal.has(m.perm));
    if(!ordemPersonalizada || !ordemPersonalizada.length) return visiveis;
    const porHref = {};
    visiveis.forEach(m => { porHref[m.href] = m; });
    const ordenados = [];
    ordemPersonalizada.forEach(href => { if(porHref[href]){ ordenados.push(porHref[href]); delete porHref[href]; } });
    Object.values(porHref).forEach(m => ordenados.push(m)); // módulo novo, ainda não tá na ordem salva -- vai pro final
    return ordenados;
  }

  function agrupadoAtivo(){ return papelGlobal === 'chefia' && !modoEdicaoSidebar && window.innerWidth > 720; }

  function renderNavAgrupado(){
    const lista = modulosVisiveisOrdenados(), porHref = {};
    lista.forEach(m => { porHref[m.href] = m; });
    const usados = new Set(FIXOS_TOPO);
    const atual = paginaAtual();
    const areaDaPagina = (AREAS.find(a => a.hrefs.includes(atual)) || {}).id || null;
    if(areaAberta === null) areaAberta = areaDaPagina;
    navRefEl.innerHTML = '';
    FIXOS_TOPO.forEach(h => { if(porHref[h]) navRefEl.appendChild(montarBotao(porHref[h])); });
    AREAS.forEach(a => {
      // dentro da área, respeita a ordem personalizada; o que não está na lista ainda vai para o final
      const itens = lista.filter(m => a.hrefs.includes(m.href));
      itens.forEach(m => usados.add(m.href));
      if(!itens.length) return;
      const aberta = areaAberta === a.id;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hs-btn hs-area' + (aberta ? ' aberta' : '') + (a.id === areaDaPagina ? ' tem-ativo' : '');
      b.innerHTML = `${svg(a.icone)}<span class="hs-label">${a.label}</span>${svg('seta').replace('class="hs-icon"', 'class="hs-icon hs-seta"')}`;
      b.addEventListener('click', (e) => { e.stopPropagation(); areaAberta = areaAberta === a.id ? null : a.id; const sb = document.querySelector('.hub-sidebar'); if(sb) sb.classList.add('hs-toque'); renderNav(); });
      navRefEl.appendChild(b);
      const sub = document.createElement('div');
      sub.className = 'hs-sub' + (aberta ? ' aberta' : '');
      itens.forEach(m => sub.appendChild(montarBotao(m)));
      navRefEl.appendChild(sub);
    });
    // módulos novos que ainda não estão em nenhuma área: aparecem soltos no fim (nada some)
    lista.filter(m => !usados.has(m.href)).forEach(m => navRefEl.appendChild(montarBotao(m)));
  }

  function renderNav(){
    if(!navRefEl) return;
    if(agrupadoAtivo()){ renderNavAgrupado(); return; }
    const lista = modulosVisiveisOrdenados();
    navRefEl.innerHTML = '';
    lista.forEach(m => {
      const btn = montarBotao(m);
      if(modoEdicaoSidebar){
        btn.draggable = true;
        btn.classList.add('hs-arrastavel');
        btn.addEventListener('click', (e)=> e.preventDefault()); // não navega enquanto tá reorganizando
        btn.addEventListener('dragstart', ()=>{ itemArrastadoHref = m.href; btn.classList.add('hs-arrastando'); });
        btn.addEventListener('dragend', ()=>{ btn.classList.remove('hs-arrastando'); });
        btn.addEventListener('dragover', (e)=>{ e.preventDefault(); btn.classList.add('hs-drag-over'); });
        btn.addEventListener('dragleave', ()=> btn.classList.remove('hs-drag-over'));
        btn.addEventListener('drop', (e)=>{
          e.preventDefault();
          btn.classList.remove('hs-drag-over');
          if(!itemArrastadoHref || itemArrastadoHref === m.href) return;
          const atual = lista.map(x=>x.href);
          const doIdx = atual.indexOf(itemArrastadoHref);
          const paraIdx = atual.indexOf(m.href);
          atual.splice(doIdx,1);
          atual.splice(paraIdx,0,itemArrastadoHref);
          ordemPersonalizada = atual;
          renderNav();
          salvarOrdemSidebar(atual);
        });
      }
      navRefEl.appendChild(btn);
    });
  }

  async function salvarOrdemSidebar(ordem){
    if(!supaRefGlobal || !userIdRefGlobal) return;
    try{
      await supaRefGlobal.from('preferencias_hub').upsert(
        { user_id: userIdRefGlobal, sidebar_ordem: ordem, atualizado_em: new Date().toISOString() },
        { onConflict: 'user_id' }
      );
    }catch(e){ /* silencioso -- reordenar é conveniência, não trava a navegação se falhar */ }
  }

  function toggleModoEdicaoSidebar(){
    modoEdicaoSidebar = !modoEdicaoSidebar;
    const aside = document.querySelector('.hub-sidebar');
    if(aside) aside.classList.toggle('hs-editando', modoEdicaoSidebar);
    const btnEditar = document.getElementById('hsBtnEditarOrdem');
    if(btnEditar) btnEditar.innerHTML = modoEdicaoSidebar
      ? `${svg('check')}<span class="hs-label">Concluir</span>`
      : `${svg('editar')}<span class="hs-label">Reorganizar</span>`;
    renderNav();
  }

  function injetarSidebar(){
    const aside = document.createElement('div');
    aside.className = 'hub-sidebar';

    const markRow = document.createElement('div');
    markRow.className = 'hs-mark-row';
    markRow.innerHTML = `<div class="hs-mark"><svg viewBox="195 207 615 585" fill="currentColor" aria-label="Bioflora"><path d="M 732.03 484.81 C 727.37 494.12 729.10 486.62 729.55 482.34 C 734.43 440.52 665.52 412.90 632.56 403.29 C 537.37 375.36 442.48 401.26 346.54 384.37 C 255.64 368.38 201.36 309.15 202.11 215.61 C 240.02 242.57 271.93 263.96 319.07 272.22 C 403.60 287.16 496.01 271.16 580.91 277.85 C 674.45 285.28 766.93 389.32 732.03 484.81 Z"/><path d="M 796.41 656.78 C 785.30 641.92 775.92 631.71 759.03 623.00 C 627.73 555.52 364.76 651.45 281.96 510.55 C 275.58 499.74 266.50 482.17 285.11 482.25 C 327.08 482.32 392.09 478.42 437.28 477.82 C 547.56 476.32 687.19 453.50 764.96 552.29 C 786.28 579.31 803.09 622.63 796.41 656.78 Z"/><path d="M 533.96 781.41 C 374.44 766.02 263.19 624.29 224.68 477.90 C 220.55 461.98 217.09 438.49 217.70 423.10 C 225.13 429.03 241.94 466.27 246.30 475.05 C 297.42 579.24 382.47 680.81 501.38 705.51 C 540.95 713.69 607.98 720.38 641.24 695.23 C 679.07 666.55 674.34 639.75 641.46 609.42 C 680.65 610.40 775.61 619.41 785.37 666.63 C 801.59 745.60 684.10 776.30 626.45 781.41 C 617.74 782.83 612.26 783.66 602.73 783.88 C 591.09 784.03 579.68 784.93 557.68 783.88 C 548.68 783.81 543.12 782.38 533.96 781.41 Z"/><path d="M 720.64 499.77 C 693.92 483.70 660.59 475.59 629.89 470.57 C 630.11 459.08 630.26 446.47 626.58 436.11 C 622.75 425.30 614.35 415.09 608.04 405.55 C 650.53 416.14 740.99 443.54 720.64 499.77 Z"/></svg></div><span class="hs-mark-nome">Hub Bioflora</span>`;
    aside.appendChild(markRow);

    const nav = document.createElement('nav');
    navRefEl = nav;
    aside.appendChild(nav);

    const bottom = document.createElement('div');
    bottom.className = 'hs-bottom';
    const editarBtn = document.createElement('button');
    editarBtn.className = 'hs-btn';
    editarBtn.id = 'hsBtnEditarOrdem';
    editarBtn.innerHTML = `${svg('editar')}<span class="hs-label">Reorganizar</span>`;
    editarBtn.addEventListener('click', toggleModoEdicaoSidebar);
    const senhaBtn = document.createElement('a');
    senhaBtn.href = 'alterar-senha.html';
    senhaBtn.className = 'hs-btn';
    senhaBtn.innerHTML = `${svg('chave')}<span class="hs-label">Alterar senha</span>`;
    const sairBtn = document.createElement('button');
    sairBtn.className = 'hs-btn';
    sairBtn.innerHTML = `${svg('sair')}<span class="hs-label">Sair</span>`;
    sairBtn.addEventListener('click', async () => {
      const supa = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      await supa.auth.signOut();
      window.location.href = 'login.html';
    });
    bottom.appendChild(editarBtn);
    bottom.appendChild(senhaBtn);
    bottom.appendChild(sairBtn);
    aside.appendChild(bottom);

    document.body.prepend(aside);
    return aside;
  }

  async function calcularNaoLidasChat(supa, userId){
    try{
      const { data: canais } = await supa.from('canais_chat').select('id');
      const idsCanais = (canais||[]).map(c=>c.id);
      let totalCanais = 0;
      if(idsCanais.length){
        const { data: leituras } = await supa.from('canais_leitura').select('canal_id,lida_ate').eq('usuario_id', userId);
        const leituraPorCanal = {};
        (leituras||[]).forEach(l => { leituraPorCanal[l.canal_id] = l.lida_ate; });
        const trintaDias = new Date(Date.now() - 30*24*60*60*1000).toISOString();
        const { data: msgs } = await supa.from('mensagens_chat').select('canal_id,criado_em').in('canal_id', idsCanais).neq('autor_id', userId).gte('criado_em', trintaDias);
        (msgs||[]).forEach(m => {
          const lida = leituraPorCanal[m.canal_id];
          if(!lida || m.criado_em > lida) totalCanais++;
        });
      }
      const { count: totalDms } = await supa.from('dm_mensagens').select('id', {count:'exact', head:true}).eq('destinatario_id', userId).eq('lida', false);
      return totalCanais + (totalDms||0);
    }catch(e){ return 0; }
  }

  function atualizarBadgeChat(total){
    const badge = document.getElementById('hsBadgeChat');
    if(!badge) return;
    badge.textContent = total > 99 ? '99+' : String(total);
    badge.classList.toggle('show', total > 0);
  }

  async function buscarMinhasPermissoes(supa, papel){
    try{
      const { data, error } = await supa
        .from('papel_permissoes')
        .select('permissoes(chave), papeis!inner(chave)')
        .eq('papeis.chave', papel);
      if(error || !data) return null; // null = "não deu pra checar" -- mostra tudo, mais seguro que esconder à toa
      return new Set(data.map(r => r.permissoes?.chave).filter(Boolean));
    }catch(e){ return null; }
  }

  async function aplicarPermissoes(aside){
    try{
      const supa = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data: { session } } = await supa.auth.getSession();
      if(!session) return;
      const { data: perfil } = await supa.from('perfis').select('papel').eq('id', session.user.id).maybeSingle();
      const papel = perfil?.papel || 'sem_papel';

      const minhasPermissoes = await buscarMinhasPermissoes(supa, papel);
      minhasPermissoesRefGlobal = minhasPermissoes;
      papelGlobal = papel;
      supaRefGlobal = supa;
      userIdRefGlobal = session.user.id;

      try{
        const { data: pref } = await supa.from('preferencias_hub').select('sidebar_ordem').eq('user_id', session.user.id).maybeSingle();
        ordemPersonalizada = pref?.sidebar_ordem || null;
      }catch(e){ ordemPersonalizada = null; }

      renderNav();

      // Não mostra o badge de "não lidas" pra quem já está DENTRO do chat
      if(paginaAtual() !== 'chat.html'){
        const total = await calcularNaoLidasChat(supa, session.user.id);
        atualizarBadgeChat(total);
        setInterval(async () => {
          const t = await calcularNaoLidasChat(supa, session.user.id);
          atualizarBadgeChat(t);
        }, 30000);
      }

      // Aviso de reaproveitamento pendente, 2x ao dia (10h e 15h),
      // só pra conferência — aparece em qualquer página do Hub
      if(papel === 'conferencia'){
        verificarAvisoReaproveitamento(supa);
        setInterval(() => verificarAvisoReaproveitamento(supa), 60000);
      }

      // Pop-up de previsão de fórmulas pra hoje (registrada ontem) --
      // pra chefia, conferência e atendente, uma vez por dia, assim
      // que abrem qualquer página do Hub
      if(['chefia','conferencia','atendente'].includes(papel)){
        verificarAvisoFormulasDiaSeguinte(supa);
      }

      // Avisos do Calendário Editorial (criados pela chefia pra uma
      // data específica) -- mesmo público do módulo, uma vez por dia
      if(['chefia','gestao','conferencia','atendente'].includes(papel)){
        verificarAvisosCalendarioEditorial(supa);
      }

      // Fórmula complexa pendente de aprovação -- avisa conferência
      // em tempo real (pop-up + som), assim que alguém registra um
      // pedido além do limite, em qualquer página do Hub
      if(papel === 'conferencia'){
        escutarAprovacaoComplexaPendente(supa);
      }
    }catch(e){ /* se der erro, deixa tudo visível — melhor mostrar de mais do que travar a navegação */ }
  }

  function tocarAlertaSonoro(){
    try{
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18].forEach(delay => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.16);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.18);
      });
    }catch(e){ /* navegador pode bloquear áudio sem interação -- segue sem som */ }
  }

  function escutarAprovacaoComplexaPendente(supa){
    supa.channel('formulas-complexas-pendentes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'formulas_complexas_registro' }, (payload) => {
        const registro = payload.new;
        if(!registro || registro.status !== 'pendente') return;
        if(payload.eventType === 'UPDATE' && payload.old && payload.old.status === 'pendente') return; // já tinha avisado
        tocarAlertaSonoro();
        mostrarPopupAprovacaoComplexaPendente(registro);
      })
      .subscribe();
  }

  function mostrarPopupAprovacaoComplexaPendente(registro){
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:28px;max-width:380px;width:100%;font-family:'Maven Pro',sans-serif;text-align:center;">
        <div style="margin-bottom:8px;color:#8B1A3A;">${svg('puzzle')}</div>
        <h3 style="font-family:'Space Grotesk',sans-serif;font-size:17px;margin:0 0 8px;color:#8B1A3A;">Fórmula complexa esperando aprovação</h3>
        <p style="font-size:13.5px;color:#6E6266;margin:0 0 20px;">Requisição ${registro.requisicao || '—'}, ${registro.quantidade} unidade(s) -- passou do limite do dia e precisa de aprovação.</p>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button id="hsAprovComplexaFechar" style="font-family:'Maven Pro',sans-serif;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;border:1px solid #E7DFE0;background:#fff;cursor:pointer;">Depois</button>
          <a href="formulas-complexas.html" style="font-family:'Maven Pro',sans-serif;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;border:none;background:#8B1A3A;color:#fff;cursor:pointer;text-decoration:none;display:inline-block;">Ir aprovar</a>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('hsAprovComplexaFechar').addEventListener('click', () => overlay.remove());
  }

  function localDateStrHS(d){ const off=d.getTimezoneOffset(); return new Date(d.getTime()-off*60000).toISOString().slice(0,10); }

  async function verificarAvisosCalendarioEditorial(supa){
    const hojeStr = localDateStrHS(new Date());
    const chave = 'calendario_avisos_popup_' + hojeStr;
    if(localStorage.getItem(chave)) return;

    try{
      const { data, error } = await supa.from('calendario_avisos').select('mensagem').eq('data', hojeStr);
      if(error || !data || !data.length) return;
      localStorage.setItem(chave, '1');
      mostrarPopupAvisosCalendario(data.map(a=>a.mensagem));
    }catch(e){ /* silencioso */ }
  }

  function mostrarPopupAvisosCalendario(mensagens){
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:28px;max-width:400px;width:100%;font-family:'Maven Pro',sans-serif;">
        <div style="font-size:36px;margin-bottom:8px;text-align:center;">📣</div>
        <h3 style="font-family:'Space Grotesk',sans-serif;font-size:17px;margin:0 0 14px;color:#8B1A3A;text-align:center;">Aviso de hoje</h3>
        <div style="margin-bottom:20px;">
          ${mensagens.map(m => `<div style="background:#F7E9EE;border-radius:10px;padding:12px 14px;margin-bottom:8px;font-size:13.5px;color:#2A2224;">${m}</div>`).join('')}
        </div>
        <div style="text-align:center;">
          <button id="hsAvisoCalFechar" style="font-family:'Maven Pro',sans-serif;font-size:13px;font-weight:600;padding:10px 22px;border-radius:8px;border:none;background:#8B1A3A;color:#fff;cursor:pointer;">Entendi</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('hsAvisoCalFechar').addEventListener('click', () => overlay.remove());
  }

  async function verificarAvisoFormulasDiaSeguinte(supa){
    const hojeStr = new Date().toISOString().slice(0,10);
    const chave = 'formulas_dia_seguinte_popup_' + hojeStr;
    if(localStorage.getItem(chave)) return;

    try{
      const ontem = new Date(); ontem.setDate(ontem.getDate()-1);
      const off = ontem.getTimezoneOffset();
      const ontemStr = new Date(ontem.getTime()-off*60000).toISOString().slice(0,10);
      const { data, error } = await supa.from('formulas_dia_seguinte').select('capsula,dermato').eq('data', ontemStr).maybeSingle();
      if(error || !data || (data.capsula===0 && data.dermato===0)) return;
      localStorage.setItem(chave, '1');
      mostrarPopupFormulasDiaSeguinte(data.capsula, data.dermato);
    }catch(e){ /* silencioso */ }
  }

  function mostrarPopupFormulasDiaSeguinte(capsula, dermato){
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:28px;max-width:380px;width:100%;font-family:'Maven Pro',sans-serif;text-align:center;">
        <div style="font-size:36px;margin-bottom:8px;">📋</div>
        <h3 style="font-family:'Space Grotesk',sans-serif;font-size:17px;margin:0 0 14px;color:#8B1A3A;">Previsão de fórmulas pra hoje</h3>
        <div style="display:flex;gap:14px;justify-content:center;margin-bottom:20px;">
          <div style="background:#F7E9EE;border-radius:12px;padding:14px 22px;">
            <div style="font-family:'Space Grotesk',sans-serif;font-size:26px;font-weight:600;color:#8B1A3A;">${capsula}</div>
            <div style="font-size:11px;color:#6E6266;text-transform:uppercase;">Cápsulas</div>
          </div>
          <div style="background:#F7E9EE;border-radius:12px;padding:14px 22px;">
            <div style="font-family:'Space Grotesk',sans-serif;font-size:26px;font-weight:600;color:#8B1A3A;">${dermato}</div>
            <div style="font-size:11px;color:#6E6266;text-transform:uppercase;">Dermato</div>
          </div>
        </div>
        <button id="hsFormulasFechar" style="font-family:'Maven Pro',sans-serif;font-size:13px;font-weight:600;padding:10px 22px;border-radius:8px;border:none;background:#8B1A3A;color:#fff;cursor:pointer;">Entendi</button>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('hsFormulasFechar').addEventListener('click', () => overlay.remove());
  }

  async function verificarAvisoReaproveitamento(supa){
    const agora = new Date();
    const hora = agora.getHours();
    const janela = (hora === 10) ? '10h' : (hora === 15) ? '15h' : null;
    if(!janela) return;

    const chave = 'reaproveitamento_aviso_' + agora.toISOString().slice(0,10) + '_' + janela;
    if(localStorage.getItem(chave)) return;

    try{
      const { data, error } = await supa.from('manipulados_nao_retirados').select('id').eq('status','disponivel').limit(1);
      if(error || !data || !data.length) return;
      localStorage.setItem(chave, '1');
      mostrarPopupReaproveitamento();
    }catch(e){ /* silencioso — não trava a página por causa de um aviso */ }
  }

  function mostrarPopupReaproveitamento(){
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:16px;padding:28px;max-width:380px;width:100%;font-family:'Maven Pro',sans-serif;text-align:center;">
        <div style="font-size:36px;margin-bottom:8px;">♻️</div>
        <h3 style="font-family:'Space Grotesk',sans-serif;font-size:17px;margin:0 0 8px;color:#8B1A3A;">Tem manipulado pra reaproveitar</h3>
        <p style="font-size:13.5px;color:#6E6266;margin:0 0 20px;">Existe pelo menos um item disponível pra reaproveitamento parado na fila. Dá uma olhada quando puder.</p>
        <div style="display:flex;gap:10px;justify-content:center;">
          <button id="hsAvisoFechar" style="font-family:'Maven Pro',sans-serif;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;border:1px solid #E7DFE0;background:#fff;cursor:pointer;">Depois</button>
          <a href="reaproveitamento.html" style="font-family:'Maven Pro',sans-serif;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;border:none;background:#8B1A3A;color:#fff;cursor:pointer;text-decoration:none;display:inline-block;">Ver agora</a>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('hsAvisoFechar').addEventListener('click', () => overlay.remove());
  }

  document.addEventListener('click', (e) => { const sb = document.querySelector('.hub-sidebar'); if(sb && sb.classList.contains('hs-toque') && !sb.contains(e.target)) sb.classList.remove('hs-toque'); });
  let larguraAnt = window.innerWidth;
  window.addEventListener('resize', () => { const m = (w) => w > 720; if(m(larguraAnt) !== m(window.innerWidth)){ larguraAnt = window.innerWidth; renderNav(); } else larguraAnt = window.innerWidth; });

  function iniciar(){
    // PWA: registra o service worker (instalação na tela inicial)
    try{ if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function(){}); }catch(e){}
    // Se a página já carregou o supabase-js, ótimo; senão carrega
    // uma cópia só pra sidebar funcionar (não interfere na página).
    // Trava a rolagem de fora quando há pop-up aberto (script compartilhado, sempre a versão mais nova)
    const ts = document.createElement('script');
    ts.src = 'trava-scroll.js?t=' + Date.now();
    document.body.appendChild(ts);
    injetarEstilos();
    const aside = injetarSidebar();
    if(window.supabase){
      aplicarPermissoes(aside);
    } else {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      script.onload = () => aplicarPermissoes(aside);
      document.head.appendChild(script);
    }
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
