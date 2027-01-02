/* Radar SOS · desenho da carteirinha (frente, verso e tela de bloqueio) num canvas.
   A prévia e os arquivos finais saem da mesma função; a diferença é a marca d'água e o QR coberto. */
(function () {
  const W = 1012, H = 638; // 85,6 × 54 mm (tamanho de cartão de banco)
  const SITE = 'https://radarcorridasma.com.br/sos/f';

  const TEMAS = {
    radar: { nome: 'Radar', topo: '#0a1240', topoTxt: '#ffffff', topoSub: '#ffd34d', corpo: '#111c58', corpo2: '#0c1548', txt: '#ffffff', rot: '#a9b7ec', linha: 'rgba(255,211,77,.10)', base: '#ffd34d', baseTxt: '#0a1240', baseRot: '#0a1240', gota: '#d7263d', listra: '#ffd34d', foto: '#1b276a', fotoIco: '#4a5799', qrMoldura: '#ffd34d', micro: 'rgba(255,255,255,.32)', logo: '#1d3fbf' },
    alerta: { nome: 'Alerta', topo: '#c81e2c', topoTxt: '#ffffff', topoSub: '#ffffff', corpo: '#ffffff', corpo2: '#f5f6fa', txt: '#0a1240', rot: '#5f6880', linha: 'rgba(200,30,44,.08)', base: '#0a1240', baseTxt: '#ffffff', baseRot: '#ffd34d', gota: '#c81e2c', listra: '#ffffff', foto: '#e3e6ee', fotoIco: '#a3aabb', qrMoldura: '#c81e2c', micro: 'rgba(10,18,64,.35)', logo: '#0a1240' },
    cobalto: { nome: 'Cobalto', topo: '#1d3fbf', topoTxt: '#ffffff', topoSub: '#ffd34d', corpo: '#f4f6fc', corpo2: '#e8ecf8', txt: '#0a1240', rot: '#5a6487', linha: 'rgba(29,63,191,.09)', base: '#ffd34d', baseTxt: '#0a1240', baseRot: '#0a1240', gota: '#c81e2c', listra: '#ffd34d', foto: '#dde3f3', fotoIco: '#9aa6cc', qrMoldura: '#1d3fbf', micro: 'rgba(10,18,64,.35)', logo: '#0a1240' },
  };

  const EXEMPLO = { nome: 'Seu nome aqui', sangue: 'A+', nasc: 'DD/MM/AAAA', doador: 's', alergias: 'Suas alergias', cond: 'Suas condições de saúde', meds: 'Seus medicamentos de uso contínuo', plano: 'Seu plano · nº da carteirinha', c1n: 'Nome do contato', c1p: 'parentesco', c1t: '00000000000', c2n: 'Segundo contato (parentesco)', c2t: '00000000000' };

  const COND = "'Radar Cond', 'Arial Narrow', sans-serif";
  const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  const fone = d => { d = String(d || '').replace(/\D/g, ''); if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return d; };

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function caber(c, txt, maxW, tam, min, peso, fam) { let t = tam; c.font = `${peso} ${t}px ${fam}`; while (t > min && c.measureText(txt).width > maxW) { t -= 1; c.font = `${peso} ${t}px ${fam}`; } return t; }
  function quebrar(c, txt, maxW, maxLin) {
    const pal = String(txt).split(/\s+/).filter(Boolean); const lin = []; let at = '';
    for (const p of pal) { const t = at ? at + ' ' + p : p; if (c.measureText(t).width <= maxW || !at) at = t; else { lin.push(at); at = p; } }
    if (at) lin.push(at);
    if (lin.length > maxLin) { const r = lin.slice(0, maxLin); let u = r[maxLin - 1]; while (u.length > 1 && c.measureText(u + '…').width > maxW) u = u.slice(0, -1); r[maxLin - 1] = u + '…'; return r; }
    return lin;
  }
  function espaco(c, txt, x, y, esp) { // texto com letras espaçadas
    if ('letterSpacing' in c) { c.letterSpacing = esp + 'px'; c.fillText(txt, x, y); c.letterSpacing = '0px'; return; }
    c.fillText(txt, x, y);
  }

  function logo(c, x, y, s, fundo) {
    c.save(); c.translate(x, y); c.scale(s / 32, s / 32);
    c.fillStyle = fundo; rr(c, 0, 0, 32, 32, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.stroke(new Path2D('M4 12a8 8 0 0 0 8-8M20 4a8 8 0 0 0 8 8M28 20a8 8 0 0 0-8 8M12 28a8 8 0 0 0-8-8'));
    c.stroke(new Path2D('M16 9l7 7-7 7-7-7z'));
    c.restore();
  }
  function cruz(c, x, y, s, cor) { c.fillStyle = cor; const b = s * 0.32; c.fillRect(x + (s - b) / 2, y, b, s); c.fillRect(x, y + (s - b) / 2, s, b); }
  function telIco(c, x, y, s, cor) { c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.fillStyle = cor; c.fill(new Path2D('M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z')); c.restore(); }
  function gota(c, cx, cy, r, cor) {
    c.beginPath(); c.moveTo(cx, cy - 1.6 * r);
    c.bezierCurveTo(cx + 0.25 * r, cy - 1.15 * r, cx + r, cy - 0.6 * r, cx + r, cy);
    c.arc(cx, cy, r, 0, Math.PI, false);
    c.bezierCurveTo(cx - r, cy - 0.6 * r, cx - 0.25 * r, cy - 1.15 * r, cx, cy - 1.6 * r);
    c.closePath();
    const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.5, r * 0.1, cx, cy, r * 1.5);
    g.addColorStop(0, '#ff5a64'); g.addColorStop(0.45, cor); g.addColorStop(1, '#7d0f1a');
    c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(cx - r * 0.45, cy - r * 0.35, r * 0.13, r * 0.26, -0.5, 0, Math.PI * 2); c.fill();
  }
  function pista(c, t, cx, cy) { // pista de atletismo ao fundo, bem clarinha
    c.save(); c.strokeStyle = t.linha; c.lineWidth = 3;
    for (let i = 0; i < 7; i++) { const w = 860 - i * 90, h = 470 - i * 62; rr(c, cx - w / 2, cy - h / 2, w, h, h / 2); c.stroke(); }
    c.restore();
  }
  function micro(c, t, y, txt) { c.save(); c.fillStyle = t.micro; c.font = `700 12px ${SANS}`; let s = ''; while (c.measureText(s).width < W) s += txt + '  ·  '; espaco(c, s, 36, y, 1.5); c.restore(); }
  function listras(c, t, x0, y0, h) { c.save(); c.beginPath(); c.rect(x0, y0, W - x0, h); c.clip(); c.strokeStyle = t.listra; c.globalAlpha = 0.85; c.lineWidth = 9; for (let x = x0 - h; x < W + h; x += 26) { c.beginPath(); c.moveTo(x, y0 + h); c.lineTo(x + h, y0); c.stroke(); } c.restore(); c.save(); const g = c.createLinearGradient(x0, 0, x0 + 90, 0); g.addColorStop(0, t.topo); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x0, y0, 90, h); c.restore(); }

  function marcaDagua(c, w, h) {
    c.save(); c.globalAlpha = 0.24; c.fillStyle = '#8a93b8'; c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2;
    c.font = `800 46px ${COND}`; c.translate(w / 2, h / 2); c.rotate(-0.24);
    for (let y = -h; y < h; y += 150) for (let x = -w; x < w; x += 300) { const dx = (Math.round(y / 150) % 2) * 150; c.strokeText('PRÉVIA', x + dx, y); c.fillText('PRÉVIA', x + dx, y); }
    c.restore();
  }

  function rotVal(c, t, rot, val, x, y, maxW, vazio) {
    c.fillStyle = t.rot; c.font = `700 17px ${SANS}`; espaco(c, rot, x, y, 1.6);
    const tem = String(val || '').trim();
    c.fillStyle = tem ? t.txt : t.rot; c.font = `${tem ? 600 : 500} 25px ${SANS}`;
    quebrar(c, tem || vazio, maxW, 3).forEach((l, i) => c.fillText(l, x, y + 36 + i * 31));
  }

  // dados para o QR: campos em ordem fixa, separados por ~, em texto de URL (bem menor que JSON em base64)
  const ORDEM = ['nome', 'sangue', 'nasc', 'doador', 'alergias', 'cond', 'meds', 'plano', 'c1n', 'c1p', 'c1t', 'c2n', 'c2t'];
  const cod = v => encodeURIComponent(String(v || '').trim()).replace(/%20/g, '+').replace(/~/g, '%7E');
  function pacote(d) {
    const v = ORDEM.map(k => (k === 'c1t' || k === 'c2t') ? String(d[k] || '').replace(/\D/g, '') : cod(d[k]));
    while (v.length && !v[v.length - 1]) v.pop();
    return SITE + '#1~' + v.join('~');
  }
  // correção de erro M (15%); se o QR ficar denso demais para o cartão, troca para L e ganha quadradinhos maiores
  function qrModulos(texto) { let q = qrcode(0, 'M'); q.addData(texto, 'Byte'); q.make(); if (q.getModuleCount() > 69) { q = qrcode(0, 'L'); q.addData(texto, 'Byte'); q.make(); } return q; }
  function desenhaQR(c, texto, x, y, s, cor) {
    const q = qrModulos(texto); const n = q.getModuleCount(); const m = s / (n + 2);
    c.fillStyle = '#fff'; c.fillRect(x, y, s, s); c.fillStyle = cor || '#0a1240';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(Math.floor(x + m * (k + 1)), Math.floor(y + m * (r + 1)), Math.ceil(m), Math.ceil(m));
  }
  function qrFalso(c, x, y, s) { // na prévia, o QR fica coberto
    c.fillStyle = '#fff'; c.fillRect(x, y, s, s); c.fillStyle = '#0a1240'; let seed = 7; const n = 33, m = s / (n + 2);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) { seed = (seed * 9301 + 49297) % 233280; if (seed / 233280 > 0.55) c.fillRect(x + m * (k + 1), y + m * (r + 1), m, m); }
    c.fillStyle = 'rgba(10,18,64,.93)'; c.fillRect(x + 8, y + s * 0.3, s - 16, s * 0.4);
    c.fillStyle = '#ffd34d'; c.textAlign = 'center'; c.font = `800 40px ${COND}`; c.fillText('PRÉVIA', x + s / 2, y + s * 0.5);
    c.fillStyle = '#fff'; c.font = `600 17px ${SANS}`; c.fillText('liberado após o Pix', x + s / 2, y + s * 0.62); c.textAlign = 'left';
  }

  function fundo(c, t) {
    c.save(); rr(c, 0, 0, W, H, 34); c.clip();
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, t.corpo); g.addColorStop(1, t.corpo2); c.fillStyle = g; c.fillRect(0, 0, W, H);
    pista(c, t, 560, 330);
  }

  function frente(c, d, tema, bloq) {
    const t = TEMAS[tema] || TEMAS.radar; fundo(c, t);
    // topo
    c.fillStyle = t.topo; c.fillRect(0, 0, W, 122); listras(c, t, 830, 0, 122);
    logo(c, 34, 25, 70, t.logo);
    c.fillStyle = t.topoTxt; c.font = `800 46px ${COND}`; espaco(c, 'CARTÃO DE EMERGÊNCIA · CORREDOR', 124, 68, 0.5);
    c.fillStyle = t.topoSub; c.font = `700 16px ${SANS}`; espaco(c, 'RADAR SOS  ·  EM CASO DE ACIDENTE, USE ESTAS INFORMAÇÕES', 126, 100, 1.6);
    // foto
    c.save(); rr(c, 36, 150, 210, 282, 16); c.clip(); c.fillStyle = t.foto; c.fillRect(36, 150, 210, 282);
    if (d.fotoImg) { const im = d.fotoImg, esc = Math.max(210 / im.width, 282 / im.height); c.drawImage(im, 36 + (210 - im.width * esc) / 2, 150 + (282 - im.height * esc) / 2, im.width * esc, im.height * esc); }
    else { c.fillStyle = t.fotoIco; c.beginPath(); c.arc(141, 255, 46, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(141, 420, 92, 92, 0, Math.PI, 0); c.fill(); }
    c.restore(); c.strokeStyle = t.rot; c.globalAlpha = 0.35; c.lineWidth = 2; rr(c, 36, 150, 210, 282, 16); c.stroke(); c.globalAlpha = 1;
    // nome
    c.fillStyle = t.rot; c.font = `700 17px ${SANS}`; espaco(c, 'NOME', 278, 176, 1.6);
    const nome = String(d.nome || '').trim().toUpperCase() || 'SEU NOME';
    c.fillStyle = d.nome ? t.txt : t.rot;
    let tam = caber(c, nome, 470, 56, 38, 800, COND);
    if (c.measureText(nome).width > 470) { c.font = `800 38px ${COND}`; quebrar(c, nome, 470, 2).forEach((l, i) => c.fillText(l, 278, 218 + i * 40)); }
    else c.fillText(nome, 278, 228);
    // nascimento e doador
    c.fillStyle = t.rot; c.font = `700 17px ${SANS}`; espaco(c, 'NASCIMENTO', 278, 318, 1.6); espaco(c, 'DOADOR DE ÓRGÃOS', 506, 318, 1.6);
    c.fillStyle = t.txt; c.font = `800 38px ${COND}`; c.fillText(d.nasc || '—', 278, 362);
    c.fillText(d.doador === 's' ? 'Sim' : d.doador === 'n' ? 'Não' : '—', 506, 362);
    // tipo sanguíneo
    gota(c, 880, 300, 80, t.gota);
    const s = d.sangue === 'nao' ? '?' : (d.sangue || '?');
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `900 ${s.length > 2 ? 64 : 80}px ${COND}`; c.fillText(s.replace('-', '−'), 880, 330);
    c.fillStyle = t.txt; c.font = `700 16px ${SANS}`; espaco(c, d.sangue === 'nao' ? 'TIPO NÃO INFORMADO' : 'TIPO SANGUÍNEO', 880, 426, 1.6); c.textAlign = 'left';
    micro(c, t, 486, 'RADAR SOS · CARTÃO DE EMERGÊNCIA · RADARCORRIDASMA.COM.BR/SOS');
    // contato principal
    c.fillStyle = t.base; c.fillRect(0, 516, W, H - 516);
    telIco(c, 36, 556, 36, t.baseRot);
    c.fillStyle = t.baseRot; c.font = `800 17px ${SANS}`; espaco(c, 'LIGAR PARA', 82, 582, 1.6);
    const quem = [d.c1n, d.c1p ? `(${d.c1p})` : ''].filter(Boolean).join(' ') || 'Contato de emergência';
    c.fillStyle = t.baseTxt; caber(c, quem, 330, 34, 24, 700, COND); c.fillText(quem, 222, 588);
    c.textAlign = 'right'; c.font = `800 52px ${COND}`; c.fillText(fone(d.c1t) || '(00) 00000-0000', 976, 596); c.textAlign = 'left';
    if (bloq) marcaDagua(c, W, H);
    c.restore();
  }

  function verso(c, d, tema, bloq) {
    const t = TEMAS[tema] || TEMAS.radar; fundo(c, t);
    c.fillStyle = t.topo; c.fillRect(0, 0, W, 98);
    cruz(c, 36, 28, 42, t.topoSub);
    c.fillStyle = t.topoTxt; c.font = `800 42px ${COND}`; espaco(c, 'INFORMAÇÕES MÉDICAS', 94, 64, 0.5);
    c.textAlign = 'right'; c.fillStyle = t.topoSub; c.font = `800 32px ${COND}`; c.fillText('SAMU 192 · BOMBEIROS 193', 976, 62); c.textAlign = 'left';
    rotVal(c, t, '⚠ ALERGIAS'.replace('⚠ ', ''), d.alergias, 36, 150, 290, 'Não informado');
    rotVal(c, t, 'CONDIÇÕES', d.cond, 346, 150, 290, 'Não informado');
    rotVal(c, t, 'MEDICAMENTOS', d.meds, 36, 318, 290, 'Não informado');
    rotVal(c, t, 'PLANO DE SAÚDE', d.plano, 346, 318, 290, 'Não informado');
    // QR
    const qx = 690, qy = 118, qs = 286;
    c.strokeStyle = t.qrMoldura; c.lineWidth = 7; const L = 34, o = 12;
    [[qx - o, qy - o, 1, 1], [qx + qs + o, qy - o, -1, 1], [qx - o, qy + qs + o, 1, -1], [qx + qs + o, qy + qs + o, -1, -1]].forEach(([x, y, a, b]) => { c.beginPath(); c.moveTo(x + a * L, y); c.lineTo(x, y); c.lineTo(x, y + b * L); c.stroke(); });
    if (bloq) qrFalso(c, qx, qy, qs); else desenhaQR(c, pacote(d), qx, qy, qs);
    c.fillStyle = t.txt; c.textAlign = 'center'; c.font = `800 18px ${SANS}`; espaco(c, 'APONTE A CÂMERA PARA', qx + qs / 2, 446, 1.4); espaco(c, 'VER A FICHA COMPLETA', qx + qs / 2, 470, 1.4); c.textAlign = 'left';
    micro(c, t, 494, 'RADAR SOS · FICHA MÉDICA DE EMERGÊNCIA · DADOS DECLARADOS PELO CORREDOR');
    c.fillStyle = t.base; c.fillRect(0, 516, W, H - 516);
    telIco(c, 36, 556, 36, t.baseRot);
    if (d.c2n || d.c2t) {
      c.fillStyle = t.baseRot; c.font = `800 17px ${SANS}`; espaco(c, '2º CONTATO', 82, 582, 1.6);
      c.fillStyle = t.baseTxt; const q = d.c2n || 'Segundo contato'; caber(c, q, 340, 34, 24, 700, COND); c.fillText(q, 222, 588);
      c.textAlign = 'right'; c.font = `800 52px ${COND}`; c.fillText(fone(d.c2t), 976, 596); c.textAlign = 'left';
    } else {
      c.fillStyle = t.baseRot; c.font = `800 17px ${SANS}`; espaco(c, 'EMERGÊNCIA', 82, 582, 1.6);
      c.fillStyle = t.baseTxt; c.font = `700 34px ${COND}`; c.fillText('Ambulância do SAMU', 222, 588);
      c.textAlign = 'right'; c.font = `800 52px ${COND}`; c.fillText('192', 976, 596); c.textAlign = 'left';
    }
    if (bloq) marcaDagua(c, W, H);
    c.restore();
  }

  // tela de bloqueio do celular (1080 × 1920); o topo fica livre para o relógio
  function bloqueio(c, d, tema) {
    const t = TEMAS[tema] || TEMAS.radar, w = 1080, h = 1920;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, t.corpo); g.addColorStop(1, t.corpo2); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.translate(-20, 700); pista(c, t, 560, 330); c.restore();
    c.fillStyle = t.topo; c.fillRect(0, 640, w, 130); cruz(c, 60, 676, 58, t.topoSub);
    c.fillStyle = t.topoTxt; c.font = `800 62px ${COND}`; c.fillText('EM CASO DE EMERGÊNCIA', 140, 730);
    c.fillStyle = t.txt; c.font = `800 70px ${COND}`; quebrar(c, String(d.nome || '').toUpperCase(), 640, 2).forEach((l, i) => c.fillText(l, 60, 880 + i * 72));
    gota(c, 900, 900, 92, t.gota); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `900 84px ${COND}`; c.fillText((d.sangue === 'nao' || !d.sangue ? '?' : d.sangue).replace('-', '−'), 900, 930); c.textAlign = 'left';
    let y = 1060;
    [['ALERGIAS', d.alergias], ['CONDIÇÕES', d.cond], ['MEDICAMENTOS', d.meds]].forEach(([r, v]) => { if (!v) return; c.fillStyle = t.rot; c.font = `700 26px ${SANS}`; espaco(c, r, 60, y, 2); c.fillStyle = t.txt; c.font = `600 36px ${SANS}`; const ls = quebrar(c, v, 560, 2); ls.forEach((l, i) => c.fillText(l, 60, y + 46 + i * 44)); y += 70 + ls.length * 44; });
    desenhaQR(c, pacote(d), 700, 1070, 320);
    c.fillStyle = t.txt; c.textAlign = 'center'; c.font = `700 22px ${SANS}`; c.fillText('FICHA COMPLETA', 860, 1428); c.textAlign = 'left';
    c.fillStyle = t.base; c.fillRect(0, 1500, w, 230);
    telIco(c, 60, 1550, 48, t.baseRot); c.fillStyle = t.baseRot; c.font = `800 26px ${SANS}`; espaco(c, 'LIGAR PARA', 124, 1586, 2);
    c.fillStyle = t.baseTxt; c.font = `700 44px ${COND}`; c.fillText([d.c1n, d.c1p ? `(${d.c1p})` : ''].filter(Boolean).join(' '), 60, 1650);
    c.font = `800 76px ${COND}`; c.textAlign = 'right'; c.fillText(fone(d.c1t), 1020, 1700); c.textAlign = 'left';
    c.fillStyle = t.micro; c.font = `700 22px ${SANS}`; c.textAlign = 'center'; c.fillText('RADAR SOS · SAMU 192 · BOMBEIROS 193', 540, 1790); c.textAlign = 'left';
  }

  window.RadarSOS = { W, H, TEMAS, EXEMPLO, frente, verso, bloqueio, pacote, fone };
})();
