// Radar SOS · carteirinha de emergência do corredor. Pix de R$ 14 pelo Mercado Pago (mesma conta do Radar Pro).
// Aqui fica só o pedido (e-mail, código e situação do Pix). Os dados da carteirinha nunca chegam ao servidor:
// ficam no celular de quem preenche e vão dentro do próprio QR.
// POST {acao:'pix', email}            → cria o Pix (ou reaproveita um pendente de menos de 20 min do mesmo e-mail)
// POST {acao:'status', pedido}        → pergunta ao Mercado Pago se caiu; devolve o código quando pago
// POST {acao:'entrar', email, codigo} → "Já comprei": libera de novo em outro aparelho
// POST ?aviso=mp                      → aviso do Mercado Pago; conferimos direto na API antes de marcar como pago
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const resp = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const PRECO = 14;
const MP = 'https://api.mercadopago.com';
const emailOk = (e: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e);
const novoCodigo = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const b = crypto.getRandomValues(new Uint8Array(6)); return [...b].map(x => a[x % a.length]).join(''); };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resp({ erro: 'método' }, 405);
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const url = new URL(req.url);

  // confere um pagamento direto no Mercado Pago e grava a situação
  const conferir = async (mpId: string) => {
    if (!token || !mpId) return null;
    const p = await fetch(`${MP}/v1/payments/${mpId}`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()).catch(() => null);
    if (!p?.id) return null;
    const ref = String(p.external_reference ?? '');
    if (!ref.startsWith('sos:')) return null;
    const pago = p.status === 'approved' && Number(p.transaction_amount) >= PRECO;
    const upd: Record<string, unknown> = { status: p.status };
    if (pago) upd.pago_em = p.date_approved ?? new Date().toISOString();
    await db.from('radar_sos_pedidos').update(upd).eq('id', ref.slice(4)).is('pago_em', null);
    if (!pago) await db.from('radar_sos_pedidos').update({ status: p.status }).eq('id', ref.slice(4));
    return p.status as string;
  };

  if (url.searchParams.get('aviso') === 'mp') {
    const corpo = await req.json().catch(() => ({}));
    const id = String(corpo?.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '').replace(/\D/g, '');
    if (id) await conferir(id);
    return resp({ ok: true });
  }

  const corpo = await req.json().catch(() => ({}));
  const acao = String(corpo?.acao ?? '');

  if (acao === 'pix') {
    const email = String(corpo?.email ?? '').trim().toLowerCase();
    if (!emailOk(email)) return resp({ erro: 'Confira o e-mail.' }, 400);
    if (!token) return resp({ erro: 'O Pix está fora do ar agora. Tente de novo mais tarde.' }, 503);
    // evita que alguém gere dezenas de Pix com o mesmo e-mail
    const desde = new Date(Date.now() - 20 * 60_000).toISOString();
    const { data: pend } = await db.from('radar_sos_pedidos').select('id, qr, qr_img, criado_em, nome_chave').eq('email', email).eq('status', 'pending').gte('criado_em', desde).order('criado_em', { ascending: false }).limit(5);
    const mesmo = pend?.find(x => x.qr && (x.nome_chave ?? null) === (/^[0-9a-f]{64}$/.test(String(corpo?.nome_chave ?? '')) ? String(corpo.nome_chave) : null));
    if (mesmo) return resp({ pedido: mesmo.id, qr: mesmo.qr, qr_img: mesmo.qr_img, valor: PRECO });
    if ((pend?.length ?? 0) >= 5) return resp({ erro: 'Muitos Pix seguidos. Espere alguns minutos.' }, 429);

    const codigo = novoCodigo();
    const nomeChave = /^[0-9a-f]{64}$/.test(String(corpo?.nome_chave ?? '')) ? String(corpo.nome_chave) : null;
    const { data: ped, error } = await db.from('radar_sos_pedidos').insert({ email, codigo, valor: PRECO, nome_chave: nomeChave }).select('id').single();
    if (error || !ped) return resp({ erro: 'Não deu para criar o pedido. Tente de novo.' }, 500);
    const r = await fetch(`${MP}/v1/payments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': ped.id },
      body: JSON.stringify({
        transaction_amount: PRECO, description: 'Radar SOS · carteirinha de emergência', payment_method_id: 'pix',
        payer: { email }, external_reference: `sos:${ped.id}`,
        notification_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/radar-sos?aviso=mp`,
        date_of_expiration: new Date(Date.now() + 30 * 60_000).toISOString().replace('Z', '-00:00'),
      }),
    }).then(x => x.json()).catch(() => null);
    const td = r?.point_of_interaction?.transaction_data;
    if (!r?.id || !td?.qr_code) { await db.from('radar_sos_pedidos').update({ status: 'erro' }).eq('id', ped.id); return resp({ erro: 'O Mercado Pago não respondeu. Tente de novo em instantes.' }, 502); }
    await db.from('radar_sos_pedidos').update({ mp_id: String(r.id), status: r.status, qr: td.qr_code, qr_img: td.qr_code_base64 }).eq('id', ped.id);
    return resp({ pedido: ped.id, qr: td.qr_code, qr_img: td.qr_code_base64, valor: PRECO });
  }

  if (acao === 'status') {
    const pedido = String(corpo?.pedido ?? '');
    if (!/^[0-9a-f-]{36}$/.test(pedido)) return resp({ erro: 'pedido' }, 400);
    let { data: p } = await db.from('radar_sos_pedidos').select('mp_id, codigo, email, pago_em, status').eq('id', pedido).maybeSingle();
    if (!p) return resp({ erro: 'pedido' }, 404);
    if (!p.pago_em && p.mp_id) { await conferir(p.mp_id); ({ data: p } = await db.from('radar_sos_pedidos').select('mp_id, codigo, email, pago_em, status').eq('id', pedido).maybeSingle()); }
    return resp(p?.pago_em ? { pago: true, codigo: p.codigo, email: p.email } : { pago: false, status: p?.status });
  }

  // Radar Pro não paga: uma carteirinha sem custo por conta Pro (corrigir os dados dela continua valendo)
  // POST {acao:'pro', liberar?:true, nome_chave} com o login do app no cabeçalho Authorization
  if (acao === 'pro') {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!jwt) return resp({ logado: false });
    const { data: u } = await db.auth.getUser(jwt);
    const user = u?.user;
    if (!user) return resp({ logado: false });
    const { data: ass } = await db.from('radar_assinaturas').select('valida_ate').eq('user_id', user.id).maybeSingle();
    const pro = user.email === 'vinikautor@gmail.com' || (!!ass?.valida_ate && new Date(ass.valida_ate) > new Date());
    const email = String(user.email ?? '').toLowerCase();
    if (!pro) return resp({ logado: true, pro: false, email });
    const nomeChave = /^[0-9a-f]{64}$/.test(String(corpo?.nome_chave ?? '')) ? String(corpo.nome_chave) : null;
    const { data: ja } = await db.from('radar_sos_pedidos').select('id, codigo, nome_chave').eq('user_id', user.id).eq('valor', 0).limit(1).maybeSingle();
    if (ja && ja.nome_chave && nomeChave && ja.nome_chave !== nomeChave) return resp({ logado: true, pro: true, email, usada: true });
    if (!corpo?.liberar) return resp({ logado: true, pro: true, email, usada: false });
    if (!nomeChave) return resp({ erro: 'Preencha o nome da carteirinha.' }, 400);
    if (ja) {
      if (!ja.nome_chave) await db.from('radar_sos_pedidos').update({ nome_chave: nomeChave }).eq('id', ja.id);
      return resp({ pago: true, codigo: ja.codigo, email });
    }
    const codigo = novoCodigo();
    const { error } = await db.from('radar_sos_pedidos').insert({ email, codigo, valor: 0, status: 'pro', pago_em: new Date().toISOString(), nome_chave: nomeChave, user_id: user.id });
    if (error) return resp({ erro: 'Não deu para liberar agora. Tente de novo.' }, 500);
    return resp({ pago: true, codigo, email });
  }

  if (acao === 'entrar') {
    const email = String(corpo?.email ?? '').trim().toLowerCase();
    const codigo = String(corpo?.codigo ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!emailOk(email) || codigo.length !== 6) return resp({ pago: false });
    // no máximo 8 tentativas erradas por e-mail a cada hora
    const { count } = await db.from('radar_sos_tentativas').select('id', { count: 'exact', head: true }).eq('email', email).gte('em', new Date(Date.now() - 3600_000).toISOString());
    if ((count ?? 0) >= 8) return resp({ pago: false, erro: 'Muitas tentativas. Espere uma hora e tente de novo.' }, 429);
    const { data } = await db.from('radar_sos_pedidos').select('codigo, nome_chave').eq('email', email).eq('codigo', codigo).not('pago_em', 'is', null).limit(1);
    if (!data?.length) await db.from('radar_sos_tentativas').insert({ email });
    return resp({ pago: !!data?.length, codigo: data?.length ? codigo : undefined, nome_chave: data?.[0]?.nome_chave ?? undefined, email });
  }

  return resp({ erro: 'ação' }, 400);
});
