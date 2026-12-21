import { expect, test, type Page } from '@playwright/test';

async function setupPhase6Mock(page: Page) {
  const adminId = '9374e90d-6a15-4fb3-a600-d2e8b339f904';
  const adminEmail = 'admin@example.com';
  let expiryDays = 7;

  const auditLogs = [
    {
      id: 1,
      user_id: adminId,
      action: 'INSERT',
      table_name: 'products',
      record_id: 'prod-1',
      old_data: null,
      new_data: { name: 'Queijo Mussarela' },
      created_at: '2026-12-20T15:00:00Z',
    },
    {
      id: 2,
      user_id: adminId,
      action: 'UPDATE',
      table_name: 'app_settings',
      record_id: 'true',
      old_data: { expiry_alert_days: 7 },
      new_data: { expiry_alert_days: 10 },
      created_at: '2026-12-20T18:00:00Z',
    },
  ];

  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    const method = req.method();

    const json = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(data),
      });

    if (path.endsWith('/auth/v1/token')) {
      return json({
        access_token: 'fake-access-token',
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: 'fake-refresh-token',
        user: { id: adminId, email: adminEmail, aud: 'authenticated', role: 'authenticated' },
      });
    }

    if (path.endsWith('/auth/v1/user') && method === 'PUT') {
      return json({ id: adminId, email: adminEmail });
    }

    if (path.endsWith('/auth/v1/logout')) return json({});
    if (path.endsWith('/rest/v1/authorized_users')) return json({ user_id: adminId });

    if (path.endsWith('/rest/v1/app_settings')) {
      if (method === 'PATCH') {
        const body = req.postDataJSON() as { expiry_alert_days: number };
        expiryDays = body.expiry_alert_days;
        return json([{ expiry_alert_days: expiryDays, updated_at: new Date().toISOString() }]);
      }
      return json({ expiry_alert_days: expiryDays, updated_at: new Date().toISOString() });
    }

    if (path.endsWith('/rest/v1/audit_log')) {
      const actionFilter = url.searchParams.get('action');
      let list = [...auditLogs];
      if (actionFilter?.startsWith('eq.')) {
        const expected = actionFilter.slice(3);
        list = list.filter((row) => row.action === expected);
      }
      return json(list);
    }

    return json([]);
  });
}

test('Fase 6 em 360px: manifest PWA, configurações, auditoria somente leitura e aviso offline', async ({
  page,
}) => {
  await setupPhase6Mock(page);

  // Manifest PWA válido e acessível
  const manifestRes = await page.request.get('/manifest.webmanifest');
  expect(manifestRes.status()).toBe(200);
  const manifest = await manifestRes.json();
  expect(manifest.name).toBe('Boa Pizza Estoque');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-segura-123');
  await page.getByRole('button', { name: 'Entrar' }).click();

  // Acessa Configurações pelo botão no cabeçalho mobile
  await page.getByRole('link', { name: 'Configurações' }).click();
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();

  // Sem gestão de usuários ou cadastro
  await expect(page.getByText(/criar usuário/i)).not.toBeVisible();
  await expect(page.getByText(/convidar/i)).not.toBeVisible();

  // Sem overflow horizontal em 360px
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);

  // Altera tema para Escuro
  await page.getByRole('button', { name: 'Escuro' }).click();
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(isDark).toBe(true);

  // Atualiza dias de alerta de validade
  await page.getByLabel(/Avisar quantos dias antes/i).fill('10');
  await page.getByRole('button', { name: 'Salvar dias de alerta' }).click();
  await expect(page.getByText('Alerta de validade atualizado para 10 dias.')).toBeVisible();

  // Validação de troca de senha e sucesso
  await page.getByLabel('Nova senha', { exact: true }).fill('curta');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('curta');
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(
    page.getByText('A nova senha deve ter pelo menos 10 caracteres.'),
  ).toBeVisible();

  await page.getByLabel('Nova senha', { exact: true }).fill('nova-senha-segura-99');
  await page.getByLabel('Confirmar nova senha', { exact: true }).fill('nova-senha-segura-99');
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  await expect(page.getByText('Senha alterada com sucesso!')).toBeVisible();

  // Filtra auditoria somente leitura por UPDATE
  await page.getByLabel('Tipo de ação').selectOption('UPDATE');
  await expect(page.getByText('Alteração', { exact: true })).toBeVisible();
  await expect(page.getByText('prod-1')).not.toBeVisible();

  // Simula queda de conexão e verifica aviso claro
  await page.evaluate(() => {
    window.dispatchEvent(new Event('offline'));
  });
  await expect(
    page.getByText('Sem conexão: conecte-se para lançar entradas e baixas'),
  ).toBeVisible();
});
