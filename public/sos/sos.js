/* Radar SOS · formulário, prévia, Pix e downloads. Os dados ficam só neste aparelho (localStorage). */
(function () {
  const S = window.RadarSOS;
  const API = 'https://xsijphfxcorjsuxiewch.supabase.co/functions/v1/radar-sos';
  const CHAVE = 'radar-sos-v1', CHAVE_COMPRA = 'radar-sos-compra', CHAVE_COMPRAS = 'radar-sos-compras', CHAVE_PEDIDO = 'radar-sos-pedido';
  const $ = id => document.getElementById(id);
  const CAMPOS = ['nome', 'nasc', 'alergias', 'cond', 'meds', 'plano', 'c1n', 'c1p', 'c1t', 'c2n', 'c2t', 'email'];

  const ler = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço: segue só na memória */ } };

  let d = Object.assign({ tema: 'radar', sangue: '', doador: '', foto: '' }, ler(CHAVE) || {});
  // cada Pix vale para uma carteirinha (um nome). Corrigir pequenos erros no nome continua valendo.
  const norm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const dist = (a, b) => { const m = a.length, n = b.length; let ant = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const at = [i]; for (let j = 1; j <= n; j++) at[j] = Math.min(ant[j] + 1, at[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = at; } return ant[n]; };
  const chaveDe = async v => { try { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('radar-sos:' + norm(v))); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return ''; } };
  let compras = ler(CHAVE_COMPRAS) || []; // [{email, codigo, nome?, chave?}]
  const antiga = ler(CHAVE_COMPRA);
  if (antiga && !compras.some(c => c.codigo === antiga.codigo)) { compras.push({ ...antiga, nome: norm(d.nome) || undefined }); gravar(CHAVE_COMPRAS, compras); }
  try { localStorage.removeItem(CHAVE_COMPRA); } catch { }
  function compraAtual() {
    const n = norm(d.nome); if (!n) return null;
    const folga = Math.max(1, Math.min(3, Math.floor(n.length * 0.15))); // corrigir erro de digitação, não trocar de pessoa
    let c = compras.find(x => x.nome && dist(x.nome, n) <= folga);
    if (!c) { c = compras.find(x => !x.nome && !x.chave); if (c) { c.nome = n; gravar(CHAVE_COMPRAS, compras); } } // compra antiga sem nome: fica com este
    return c || null;
  }
  async function conferirChave() { // compra liberada em outro aparelho: confere pelo nome embaralhado
    if (!compras.some(x => x.chave && !x.nome) || !norm(d.nome)) return;
    const h = await chaveDe(d.nome); const c = compras.find(x => x.chave === h && !x.nome);
    if (c) { c.nome = norm(d.nome); gravar(CHAVE_COMPRAS, compras); desenhar(); if (passo === 3) mostrarFinal(); }
  }
  let lado = 'f', passo = 0, fotoImg = null;

  if (/Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent)) $('avisoIg').hidden = false;
  // aberto pelo menu Mais do aplicativo: botão para voltar
  const doApp = new URLSearchParams(location.search).get('de') === 'app' || sessionStorage.getItem('radar-sos-de-app') === '1';
  if (doApp) { try { sessionStorage.setItem('radar-sos-de-app', '1'); } catch { } $('voltarApp').hidden = false; $('voltarApp').onclick = () => { location.href = '/?pro'; }; }

  // ── máscaras
  const mData = v => { v = v.replace(/\D/g, '').slice(0, 8); return v.length > 4 ? `${v.slice(0, 2)}/${v.slice(2, 4)}/${v.slice(4)}` : v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v; };
  const mFone = v => { v = v.replace(/\D/g, '').slice(0, 11); if (v.length <= 2) return v.length ? `(${v}` : ''; if (v.length <= 6) return `(${v.slice(0, 2)}) ${v.slice(2)}`; if (v.length <= 10) return `(${v.slice(0, 2)}) ${v.slice(2, 6)}-${v.slice(6)}`; return `(${v.slice(0, 2)}) ${v.slice(2, 7)}-${v.slice(7)}`; };
  const MASC = { nasc: mData, c1t: mFone, c2t: mFone };

  CAMPOS.forEach(k => {
    const el = $(k); if (!el) return;
    if (d[k] && !MASC[k] && el.maxLength > 0) d[k] = String(d[k]).slice(0, el.maxLength); // dado salvo antes de um limite novo
    if (d[k]) el.value = MASC[k] ? MASC[k](d[k]) : d[k];
    el.addEventListener('input', () => {
      if (MASC[k]) { const v = MASC[k](el.value); if (v !== el.value) el.value = v; }
      d[k] = (k === 'c1t' || k === 'c2t') ? el.value.replace(/\D/g, '') : el.value;
      el.classList.remove('ruim'); salvar(); desenhar();
      if (k === 'nome') { conferirChave(); if (passo === 3) mostrarFinal(); }
    });
  });

  function escolha(grupo, chave) {
    const bs = [...$(grupo).querySelectorAll('[data-v]')];
    const marca = () => bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d[chave])));
    bs.forEach(b => b.addEventListener('click', () => { d[chave] = d[chave] === b.dataset.v ? '' : b.dataset.v; $(grupo).classList.remove('ruim'); marca(); salvar(); desenhar(); }));
    marca();
  }
  escolha('sangue', 'sangue'); escolha('doador', 'doador');

  // ── modelo e lado
  document.querySelectorAll('[data-tema]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.tema === d.tema));
    b.addEventListener('click', () => { d.tema = b.dataset.tema; document.querySelectorAll('[data-tema]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); salvar(); desenhar(); });
  });
  const setLado = l => { lado = l; $('ladoF').setAttribute('aria-pressed', String(l === 'f')); $('ladoV').setAttribute('aria-pressed', String(l === 'v')); desenhar(); };
  $('ladoF').onclick = () => setLado('f'); $('ladoV').onclick = () => setLado('v');

  // ── foto (reduzida e guardada só aqui)
  $('btnFoto').onclick = () => $('arqFoto').click();
  $('arqFoto').onchange = e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const url = URL.createObjectURL(f); const im = new Image();
    im.onload = () => {
      const cw = 360, ch = 484, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const esc = Math.max(cw / im.width, ch / im.height); cv.getContext('2d').drawImage(im, (cw - im.width * esc) / 2, (ch - im.height * esc) / 2.6, im.width * esc, im.height * esc);
      d.foto = cv.toDataURL('image/jpeg', 0.85); URL.revokeObjectURL(url); carregarFoto(); salvar();
    };
    im.src = url;
  };
  function carregarFoto() {
    if (!d.foto) { fotoImg = null; desenhar(); return; }
    const im = new Image(); im.onload = () => { fotoImg = im; $('miniFoto').style.backgroundImage = `url(${d.foto})`; $('miniFoto').innerHTML = ''; $('txtFoto').textContent = 'Trocar foto'; desenhar(); }; im.src = d.foto;
  }

  function salvar() { const { email, ...resto } = d; gravar(CHAVE, { ...resto, email }); }
  const preenchido = () => ['nome', 'sangue', 'nasc', 'doador', 'alergias', 'cond', 'meds', 'plano', 'c1n', 'c1t', 'c2n', 'c2t'].some(k => String(d[k] || '').trim()) || !!d.foto;
  const dadosCartao = () => preenchido() ? { ...d, fotoImg } : { ...S.EXEMPLO, fotoImg: null };

  // ── prévia
  const cv = $('cartao'), cx = cv.getContext('2d');
  function desenhar() {
    const usa = preenchido();
    $('etiqueta').className = usa ? 'etiqueta seu' : 'etiqueta';
    const compra = compraAtual();
    $('etiqueta').innerHTML = usa ? (compra ? '<span>LIBERADA</span> Esta é a sua carteirinha · <button type="button" class="link-nova" id="novaTopo">Fazer outra</button>' : '<span>SUA PRÉVIA</span> A marca d’água sai depois do Pix') : '<span>EXEMPLO</span> Preencha abaixo e ele vira o seu';
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
    const bloq = !(compra && usa);
    (lado === 'f' ? S.frente : S.verso)(cx, dadosCartao(), d.tema, bloq);
  }

  // ── passos
  const caixas = [...document.querySelectorAll('[data-passo]')];
  function irPara(n) {
    if (n > passo && !validar(passo, n)) return;
    passo = n; caixas.forEach((c, i) => c.hidden = i !== n);
    [...$('passos').children].forEach((li, i) => li.className = i < n ? 'feito' : i === n ? 'atual' : '');
    if (n === 1) setLado('v'); else if (n === 0 || n === 2) setLado('f');
    if (n === 3) mostrarFinal();
    const topo = $('passos').getBoundingClientRect().top + scrollY - 10; if (scrollY > topo) scrollTo({ top: topo, behavior: 'smooth' });
  }
  function validar(de, ate) {
    for (let p = de; p < ate; p++) {
      if (p === 0) {
        const falta = []; if (!String(d.nome || '').trim()) { falta.push('seu nome'); $('nome').classList.add('ruim'); }
        if (!d.sangue) { falta.push('seu tipo sanguíneo (ou “Não sei meu tipo”)'); $('sangue').classList.add('ruim'); }
        if (d.nasc && !/^\d{2}\/\d{2}\/\d{4}$/.test(d.nasc)) { falta.push('a data completa (DD/MM/AAAA)'); $('nasc').classList.add('ruim'); }
        $('msg0').textContent = falta.length ? 'Falta preencher ' + falta.join(' e ') + '.' : '';
        if (falta.length) { if (passo !== 0) irPara(0); return false; }
      }
      if (p === 2) {
        const falta = []; if (!String(d.c1n || '').trim()) { falta.push('o nome do contato'); $('c1n').classList.add('ruim'); }
        const t = String(d.c1t || ''); if (t.length < 10) { falta.push('o telefone com DDD'); $('c1t').classList.add('ruim'); }
        if (d.c2t && d.c2t.length < 10) { falta.push('o telefone do segundo contato com DDD'); $('c2t').classList.add('ruim'); }
        $('msg2').textContent = falta.length ? 'Falta preencher ' + falta.join(' e ') + '.' : '';
        if (falta.length) { if (passo !== 2) irPara(2); return false; }
      }
    }
    return true;
  }
  document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => irPara(Number(b.dataset.ir))));
  $('passos').querySelectorAll('li').forEach((li, i) => { li.style.cursor = 'pointer'; li.onclick = () => irPara(i); });

  // ── Pix
  async function api(corpo, token) {
    const h = { 'Content-Type': 'application/json' }; if (token) h.Authorization = 'Bearer ' + token;
    const r = await fetch(API, { method: 'POST', headers: h, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({})); if (!r.ok && !j.erro) j.erro = 'Sem conexão. Tente de novo.'; return j;
  }
  let espera = null;
  // ── Radar Pro: usa o login do app (mesmo site) para liberar sem custo
  const SB = 'https://xsijphfxcorjsuxiewch.supabase.co', CHAVE_PUB = 'sb_publishable_oWDv6oIHYdRlbCjDveP-7Q_5iXwUjJ1', SESSAO = 'radar-pro-auth';
  async function tokenApp() {
    let ss; try { ss = JSON.parse(localStorage.getItem(SESSAO) || 'null'); } catch { ss = null; }
    if (!ss || !ss.access_token) return null;
    if ((ss.expires_at || 0) * 1000 - Date.now() > 60_000) return ss.access_token;
    if (!ss.refresh_token) return null;
    try { // renova do mesmo jeito que o app faria e grava de volta, para o app continuar logado
      const r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: CHAVE_PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: ss.refresh_token }) });
      if (!r.ok) return null; const n = await r.json(); if (!n.access_token) return null;
      localStorage.setItem(SESSAO, JSON.stringify({ ...ss, ...n, expires_at: Math.floor(Date.now() / 1000) + (n.expires_in || 3600) }));
      return n.access_token;
    } catch { return null; }
  }
  let conta = null; // {logado, pro, email, usada}
  async function verConta() {
    const tk = await tokenApp(); if (!tk) { conta = { logado: false }; return; }
    const chave = norm(d.nome) ? await chaveDe(d.nome) : undefined;
    conta = await api({ acao: 'pro', nome_chave: chave }, tk).catch(() => ({ logado: false }));
    if (conta.email && !$('email').value) { $('email').value = conta.email; d.email = conta.email; }
  }
  function mostrarConta() {
    const c = conta || { logado: false }, gratis = c.pro && !c.usada;
    $('proBox').hidden = !gratis; $('pixForm').hidden = gratis;
    $('proUsada').hidden = !(c.pro && c.usada); $('proConvite').hidden = !!c.logado;
  }
  $('btnPro').onclick = async () => {
    $('msgPro').textContent = ''; $('btnPro').disabled = true; $('btnPro').textContent = 'Liberando…';
    try {
      const tk = await tokenApp(); const chave = await chaveDe(d.nome);
      const j = tk ? await api({ acao: 'pro', liberar: true, nome_chave: chave }, tk) : { erro: 'Entre no app de novo para liberar.' };
      if (j.pago) liberar({ email: j.email, codigo: j.codigo, nome: norm(d.nome), chave });
      else if (j.usada) { conta = { ...conta, usada: true }; mostrarConta(); }
      else $('msgPro').textContent = j.erro || 'Não deu para liberar agora. Tente de novo.';
    } catch { $('msgPro').textContent = 'Sem conexão. Tente de novo.'; }
    finally { $('btnPro').disabled = false; $('btnPro').textContent = 'Liberar sem custo'; }
  };
  function mostrarFinal() {
    if (!compraAtual()) { mostrarConta(); verConta().then(mostrarConta); }
    const compra = compraAtual();
    $('pagar').hidden = !!compra; $('pago').hidden = !compra; $('novaNota').hidden = !compras.length;
    if (compra) { $('codigo').textContent = compra.codigo; $('testarQR').href = S.pacote(d); $('donoCompra').textContent = String(d.nome || '').trim(); }
    else {
      const p = ler(CHAVE_PEDIDO);
      // o Pix pendente só volta se for desta mesma carteirinha e ainda estiver valendo
      if (p && Date.now() - p.em < 30 * 60_000 && (!p.nome || p.nome === norm(d.nome))) mostrarPix(p);
      else { clearInterval(espera); $('pixBox').hidden = true; }
    }
  }
  $('btnPix').onclick = async () => {
    const email = String($('email').value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { $('email').classList.add('ruim'); $('msg3').textContent = 'Confira o e-mail.'; return; }
    $('msg3').textContent = ''; $('btnPix').disabled = true; $('btnPix').textContent = 'Gerando o Pix…';
    try {
      const chave = await chaveDe(d.nome);
      const j = await api({ acao: 'pix', email, nome_chave: chave || undefined });
      if (j.erro || !j.pedido) { $('msg3').textContent = j.erro || 'Não deu para gerar o Pix.'; return; }
      const p = { pedido: j.pedido, qr: j.qr, qr_img: j.qr_img, em: Date.now(), nome: norm(d.nome), chave }; gravar(CHAVE_PEDIDO, p); mostrarPix(p);
    } catch { $('msg3').textContent = 'Sem conexão. Tente de novo.'; }
    finally { $('btnPix').disabled = false; $('btnPix').textContent = 'Pagar R$ 14 no Pix'; }
  };
  function mostrarPix(p) {
    $('pixBox').hidden = false; $('pixImg').src = 'data:image/png;base64,' + p.qr_img;
    $('copiarPix').onclick = async () => { try { await navigator.clipboard.writeText(p.qr); } catch { const t = document.createElement('textarea'); t.value = p.qr; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } $('copiarPix').textContent = 'Código copiado'; setTimeout(() => $('copiarPix').textContent = 'Copiar código Pix', 2500); };
    clearInterval(espera);
    const ver = async () => {
      if (Date.now() - p.em > 31 * 60_000) { clearInterval(espera); $('pixBox').hidden = true; $('msg3').textContent = 'Este Pix venceu. Toque em Pagar para gerar outro.'; try { localStorage.removeItem(CHAVE_PEDIDO); } catch { } return; }
      const j = await api({ acao: 'status', pedido: p.pedido }).catch(() => ({}));
      if (j.pago) { clearInterval(espera); liberar({ email: j.email, codigo: j.codigo, nome: p.nome, chave: p.chave }); }
    };
    espera = setInterval(ver, 4000); ver();
  }
  function liberar(c) {
    if (!c.nome && !c.chave && norm(d.nome)) c.nome = norm(d.nome);
    const i = compras.findIndex(x => x.codigo === c.codigo);
    if (i >= 0) compras[i] = { ...compras[i], ...Object.fromEntries(Object.entries(c).filter(([, v]) => v)) }; else compras.push(c);
    gravar(CHAVE_COMPRAS, compras); try { localStorage.removeItem(CHAVE_PEDIDO); } catch { }
    conferirChave();
    $('pixBox').hidden = true; desenhar(); if (passo === 3) mostrarFinal();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !compraAtual()) { const p = ler(CHAVE_PEDIDO); if (p && (!p.nome || p.nome === norm(d.nome))) api({ acao: 'status', pedido: p.pedido }).then(j => j.pago && liberar({ email: j.email, codigo: j.codigo, nome: p.nome, chave: p.chave })).catch(() => { }); } });

  // ── Já comprei
  const abrir = id => $(id).classList.add('aberto');
  document.querySelectorAll('.modal').forEach(m => { m.addEventListener('click', e => { if (e.target === m || e.target.hasAttribute('data-fechar')) m.classList.remove('aberto'); }); });
  $('jaComprei').onclick = () => { if (compraAtual()) { irPara(preenchido() ? 3 : 0); return; } $('eEmail').value = d.email || ''; abrir('modalEntrar'); };
  $('btnEntrar').onclick = async () => {
    $('msgE').textContent = ''; $('btnEntrar').disabled = true;
    const j = await api({ acao: 'entrar', email: $('eEmail').value, codigo: $('eCod').value }).catch(() => ({}));
    $('btnEntrar').disabled = false;
    if (!j.pago) { $('msgE').textContent = j.erro || 'Não achei uma compra paga com esse e-mail e código.'; return; }
    $('modalEntrar').classList.remove('aberto'); liberar({ email: j.email, codigo: j.codigo, chave: j.nome_chave });
    await conferirChave();
    if (compraAtual()) irPara(3);
    else { irPara(0); $('msg0').textContent = j.nome_chave ? 'Compra encontrada. Ela vale para a carteirinha feita com o nome usado no pagamento: preencha com esse mesmo nome.' : 'Compra encontrada. Preencha seus dados.'; }
  };

  // ── arquivos finais (só depois do Pix)
  const nomeArq = s => 'radar-sos-' + String(d.nome || 'carteirinha').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + s;
  function render(fn, w, h, k) { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); fn(x, { ...d, fotoImg }, d.tema, false); return c; }
  const blobDe = (c, tipo, q) => new Promise(r => c.toBlob(r, tipo, q));
  let jsPdfPronto = null;
  const carregaPdf = () => jsPdfPronto || (jsPdfPronto = new Promise((ok, erro) => { const s = document.createElement('script'); s.src = '/sos/vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = erro; document.head.appendChild(s); }));

  async function entregar(blob, nome, titulo, imgUrl) {
    const url = URL.createObjectURL(blob);
    $('arqTit').textContent = titulo; $('arqLink').href = url; $('arqLink').download = nome;
    $('arqImg').hidden = !imgUrl; if (imgUrl) $('arqImg').src = url;
    $('arqDica').textContent = imgUrl ? 'Se não baixou sozinho, segure o dedo na imagem e escolha salvar.' : 'Toque em Baixar. No iPhone, o PDF abre e você salva pelo botão de compartilhar.';
    const arq = new File([blob], nome, { type: blob.type });
    const pode = navigator.canShare && navigator.canShare({ files: [arq] });
    $('arqShare').hidden = !pode; $('arqShare').onclick = () => navigator.share({ files: [arq], title: 'Radar SOS' }).catch(() => { });
    abrir('modalArq');
    const a = document.createElement('a'); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  }

  document.querySelectorAll('[data-baixar]').forEach(b => b.addEventListener('click', async () => {
    if (!compraAtual()) return;
    const tipo = b.dataset.baixar; const antes = b.innerHTML; b.disabled = true; b.textContent = 'Preparando…';
    try {
      if (tipo === 'frente' || tipo === 'verso') {
        const c = render(tipo === 'frente' ? S.frente : S.verso, S.W, S.H, 2);
        await entregar(await blobDe(c, 'image/png'), nomeArq(tipo + '.png'), tipo === 'frente' ? 'Frente' : 'Verso', true);
      } else if (tipo === 'bloqueio') {
        const c = render(S.bloqueio, 1080, 1920, 1);
        await entregar(await blobDe(c, 'image/png'), nomeArq('tela-de-bloqueio.png'), 'Tela de bloqueio', true);
      } else if (tipo === 'pdf') {
        await carregaPdf();
        const f = render(S.frente, S.W, S.H, 2).toDataURL('image/jpeg', 0.95), v = render(S.verso, S.W, S.H, 2).toDataURL('image/jpeg', 0.95);
        const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
        const cw = 85.6, ch = 54, x0 = (210 - cw * 2) / 2;
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.setTextColor(10, 18, 64); pdf.text('Radar SOS · carteirinha de emergência', x0, 18);
        pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9.5); pdf.setTextColor(90, 100, 130);
        pdf.text('Imprima em tamanho real (100%, sem "ajustar à página"). Recorte pela linha de fora, dobre na linha tracejada,', x0, 25);
        pdf.text('cole as duas faces e plastifique. São duas cópias: uma para a pochete, outra para a mochila ou o carro.', x0, 29.5);
        [40, 112].forEach(y => {
          pdf.addImage(f, 'JPEG', x0, y, cw, ch); pdf.addImage(v, 'JPEG', x0 + cw, y, cw, ch);
          pdf.setDrawColor(150); pdf.setLineWidth(0.2); pdf.rect(x0, y, cw * 2, ch);
          pdf.setLineDashPattern([1.5, 1.5], 0); pdf.line(x0 + cw, y - 4, x0 + cw, y + ch + 4); pdf.setLineDashPattern([], 0);
          pdf.setFontSize(7.5); pdf.text('dobre aqui', x0 + cw, y + ch + 7, { align: 'center' });
        });
        pdf.setFontSize(8); pdf.text('Os dados foram informados pelo próprio corredor. Não substitui documento oficial. radarcorridasma.com.br/sos', x0, 190);
        await entregar(pdf.output('blob'), nomeArq('para-imprimir.pdf'), 'PDF para imprimir', false);
      }
    } catch (e) { alert('Não deu para gerar o arquivo. Tente de novo.'); }
    finally { b.disabled = false; b.innerHTML = antes; }
  }));

  // ── começo
  const fonte = document.fonts && document.fonts.load ? document.fonts.load("800 40px 'Radar Cond'") : Promise.resolve();
  carregarFoto(); desenhar(); fonte.then(desenhar, desenhar);
  verConta().then(mostrarConta);
  conferirChave().then(() => { if (compraAtual() && preenchido()) irPara(3); });
  // começar a carteirinha de outra pessoa (os dados desta saem do aparelho; a compra continua guardada)
  let confirmaNova = 0;
  const novaCarteirinha = botao => {
    if (Date.now() - confirmaNova > 4000) { confirmaNova = Date.now(); const antes = botao.textContent; botao.textContent = 'Toque de novo para confirmar'; setTimeout(() => { if (botao.isConnected) botao.textContent = antes; }, 4000); return; }
    gravar(CHAVE, { tema: d.tema, email: d.email, sangue: '', doador: '', foto: '' }); try { localStorage.removeItem(CHAVE_PEDIDO); } catch { }
    location.href = location.pathname + '?nova=' + Date.now();
  };
  $('novaCarteirinha').onclick = () => novaCarteirinha($('novaCarteirinha'));
  $('etiqueta').addEventListener('click', e => { if (e.target.id === 'novaTopo') novaCarteirinha(e.target); }); // quem já comprou volta direto para os arquivos
})();
