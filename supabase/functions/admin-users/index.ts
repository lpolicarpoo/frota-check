// FrotaCheck — gestão de usuários (cria, altera, exclui) com a chave de serviço, que fica só no servidor.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const ROLES = ['motorista', 'gestor', 'financeiro', 'gerencial'];
const emailOf = (login: string) => (login.includes('@') ? login : `${login}@usuarios.frotacheck.app`).toLowerCase();
const normLogin = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/[^a-z0-9._@-]/g, '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const body = await req.json();
    const action = body.action as string;

    // primeira configuração: cria o master quando ainda não existe nenhum usuário
    if (action === 'bootstrap') {
      const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true });
      if ((count ?? 0) > 0) return json({ error: 'Sistema já configurado' }, 403);
      const login = normLogin(body.login);
      const { data, error } = await admin.auth.admin.createUser({ email: emailOf(login), password: body.password, email_confirm: true });
      if (error) return json({ error: error.message }, 400);
      const { error: e2 } = await admin.from('profiles').insert({ id: data.user.id, app_id: 'm1', login, nome: body.nome || 'Master', role: 'master', ativo: true, trocar_senha: false });
      if (e2) return json({ error: e2.message }, 400);
      return json({ ok: true });
    }

    // quem está chamando?
    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: who } = await admin.auth.getUser(token);
    if (!who?.user) return json({ error: 'Não autenticado' }, 401);
    const { data: me } = await admin.from('profiles').select('*').eq('id', who.user.id).single();
    if (!me || !me.ativo) return json({ error: 'Sem acesso' }, 403);
    const canEdit = (role: string) => role !== 'master' && (me.role === 'master' || me.role === 'gerencial' || (me.role === 'gestor' && role === 'motorista'));
    const canGive = (role: string) => ROLES.includes(role) && (me.role === 'master' || me.role === 'gerencial' || role === 'motorista');

    if (action === 'create') {
      const login = normLogin(body.login);
      if (!login || !body.nome) return json({ error: 'Informe nome e usuário' }, 400);
      if (!canGive(body.role)) return json({ error: 'Você não pode dar este perfil' }, 403);
      if (String(body.password || '').length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres' }, 400);
      const { data: ex } = await admin.from('profiles').select('id').eq('login', login).maybeSingle();
      if (ex) return json({ error: `O usuário "${login}" já existe` }, 409);
      const { data, error } = await admin.auth.admin.createUser({ email: emailOf(login), password: body.password, email_confirm: true });
      if (error) return json({ error: error.message }, 400);
      const row = { id: data.user.id, app_id: body.app_id || crypto.randomUUID().slice(0, 12), login, nome: body.nome, role: body.role, ativo: body.ativo !== false, trocar_senha: body.trocar !== false, extra: body.extra || {} };
      const { error: e2 } = await admin.from('profiles').insert(row);
      if (e2) { await admin.auth.admin.deleteUser(data.user.id); return json({ error: e2.message }, 400); }
      return json({ ok: true, profile: row });
    }

    const { data: alvo } = await admin.from('profiles').select('*').eq('app_id', body.app_id).maybeSingle();
    if (!alvo) return json({ error: 'Usuário não encontrado' }, 404);
    if (alvo.id === me.id) return json({ error: 'Use "Minha senha" para alterar o seu próprio acesso' }, 403);
    if (!canEdit(alvo.role)) return json({ error: 'Você não tem permissão para alterar este usuário' }, 403);

    if (action === 'update') {
      const patch: Record<string, unknown> = {};
      if (body.nome) patch.nome = body.nome;
      if (body.role) { if (!canGive(body.role)) return json({ error: 'Você não pode dar este perfil' }, 403); patch.role = body.role; }
      if (typeof body.ativo === 'boolean') patch.ativo = body.ativo;
      if (body.extra) patch.extra = body.extra;
      const authPatch: Record<string, unknown> = {};
      if (body.login) {
        const login = normLogin(body.login);
        if (login !== alvo.login) {
          const { data: ex } = await admin.from('profiles').select('id').eq('login', login).maybeSingle();
          if (ex) return json({ error: `O usuário "${login}" já existe` }, 409);
          patch.login = login; authPatch.email = emailOf(login); authPatch.email_confirm = true;
        }
      }
      if (body.password) {
        if (String(body.password).length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres' }, 400);
        authPatch.password = body.password; patch.trocar_senha = true; patch.senha_em = new Date().toISOString();
      }
      if (body.ativo === false) authPatch.ban_duration = '876000h';
      if (body.ativo === true) authPatch.ban_duration = 'none';
      if (Object.keys(authPatch).length) { const { error } = await admin.auth.admin.updateUserById(alvo.id, authPatch); if (error) return json({ error: error.message }, 400); }
      const { error } = await admin.from('profiles').update(patch).eq('id', alvo.id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }

    if (action === 'delete') {
      const { error } = await admin.auth.admin.deleteUser(alvo.id);
      if (error) return json({ error: error.message }, 400);
      return json({ ok: true });
    }
    return json({ error: 'Ação inválida' }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
