import { expect, test, type Page } from '@playwright/test';

async function setupPhase5Mock(page: Page) {
  const adminId = '9374e90d-6a15-4fb3-a600-d2e8b339f904';
  const adminEmail = 'admin@example.com';
  let rpcCalls = 0;

  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;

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

    if (path.endsWith('/auth/v1/logout')) return json({});
    if (path.endsWith('/rest/v1/authorized_users')) return json({ user_id: adminId });
    if (path.endsWith('/rest/v1/app_settings')) return json({ expiry_alert_days: 7 });

    if (path.endsWith('/rest/v1/rpc/get_cost_balance')) {
      rpcCalls += 1;
      const body = req.postDataJSON() as { p_start_date: string; p_end_date: string };

      if (body.p_start_date === '2020-01-01') {
        return json({
          period: { start_date: body.p_start_date, end_date: body.p_end_date },
          summary: {
            opening_balance: 0,
            purchases: 0,
            consumption: 0,
            losses: 0,
            closing_balance: 0,
          },
          daily: [
            { date: '2020-01-01', purchases: 0, consumption: 0, losses: 0 },
            { date: '2020-01-02', purchases: 0, consumption: 0, losses: 0 },
          ],
          by_category: [],
          by_product: [],
        });
      }

      return json({
        period: { start_date: body.p_start_date, end_date: body.p_end_date },
        summary: {
          opening_balance: 160,
          purchases: 300,
          consumption: 220,
          losses: 30,
          closing_balance: 210,
        },
        daily: [
          { date: '2026-12-18', purchases: 200, consumption: 80, losses: 0 },
          { date: '2026-12-19', purchases: 100, consumption: 90, losses: 30 },
          { date: '2026-12-20', purchases: 0, consumption: 50, losses: 0 },
        ],
        by_category: [
          {
            category_id: 'cat-ing',
            category_name: 'Ingredientes',
            purchases: 220,
            consumption: 180,
            losses: 30,
          },
          {
            category_id: 'cat-beb',
            category_name: 'Bebidas',
            purchases: 80,
            consumption: 40,
            losses: 0,
          },
        ],
        by_product: [
          {
            product_id: 'p1',
            product_name: 'Queijo Mussarela',
            category_id: 'cat-ing',
            category_name: 'Ingredientes',
            unit: 'kg',
            quantity_purchased: 10,
            value_purchased: 220,
            quantity_consumed: 6,
            value_consumed: 180,
            quantity_losses: 1,
            value_losses: 30,
            closing_quantity: 3,
            closing_value: 90,
            consumed_percent: 60,
          },
          {
            product_id: 'p2',
            product_name: 'Refrigerante 2L',
            category_id: 'cat-beb',
            category_name: 'Bebidas',
            unit: 'unidade',
            quantity_purchased: 4,
            value_purchased: 80,
            quantity_consumed: 2,
            value_consumed: 40,
            quantity_losses: 0,
            value_losses: 0,
            closing_quantity: 2,
            closing_value: 40,
            consumed_percent: 50,
          },
        ],
      });
    }

    return json([]);
  });

  return { getRpcCalls: () => rpcCalls };
}

test('Fase 5 em 360px: relatório sob demanda, balancete, gráficos e período vazio', async ({
  page,
}) => {
  const mock = await setupPhase5Mock(page);

  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-segura-123');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await page.getByRole('link', { name: 'Relatórios', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Relatórios' })).toBeVisible();

  // Não gera automaticamente antes do usuário pedir
  expect(mock.getRpcCalls()).toBe(0);
  await expect(page.getByText('Pronto para gerar')).toBeVisible();

  // Gera relatório sob demanda
  await page.getByRole('button', { name: 'Gerar relatório' }).click();
  await expect(page.getByText('Balancete do período (R$)')).toBeVisible();
  expect(mock.getRpcCalls()).toBe(1);

  const balanceteCard = page.locator('div').filter({ hasText: 'Balancete do período (R$)' }).first();
  await expect(balanceteCard.getByText('R$ 160,00').first()).toBeVisible();
  await expect(balanceteCard.getByText('R$ 300,00').first()).toBeVisible();
  await expect(balanceteCard.getByText('R$ 220,00').first()).toBeVisible();
  await expect(balanceteCard.getByText('R$ 30,00').first()).toBeVisible();
  await expect(balanceteCard.getByText('R$ 210,00').first()).toBeVisible();

  // Verifica gráficos Recharts renderizados
  await expect(page.locator('.recharts-wrapper').first()).toBeVisible();
  await expect(page.getByText('Exportar CSV')).toBeVisible();
  await expect(page.getByText('Imprimir / PDF')).toBeVisible();

  // Sem rolagem horizontal em 360px
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);

  // Período vazio tratado
  await page.getByLabel('De', { exact: true }).fill('2020-01-01');
  await page.getByLabel('Até', { exact: true }).fill('2020-01-02');
  await page.getByRole('button', { name: 'Gerar relatório' }).click();
  await expect(page.getByText(/Nenhuma movimentação nem saldo registrado/i)).toBeVisible();
});
