import { expect, test, type Page } from '@playwright/test';

const XSS_PRODUCT_NAME = '<script>window.__xss=1;alert(1)</script><img src=x onerror="window.__xss=2">';
const XSS_NOTE = '<b>nota</b><script>window.__xss=3</script>';

async function setupXssMock(page: Page) {
  const adminId = '9374e90d-6a15-4fb3-a600-d2e8b339f904';
  const adminEmail = 'admin@example.com';
  const now = new Date().toISOString();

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
    if (path.endsWith('/rest/v1/categories')) {
      return json([
        {
          id: 'cat-1',
          name: 'Ingredientes',
          default_alert_threshold: 5,
          active: true,
          created_at: now,
          updated_at: now,
        },
      ]);
    }
    if (path.endsWith('/rest/v1/v_product_stock')) {
      return json([
        {
          product_id: 'prod-xss',
          product_name: XSS_PRODUCT_NAME,
          category_id: 'cat-1',
          category_name: 'Ingredientes',
          unit: 'kg',
          tracks_expiry: false,
          active: true,
          total_quantity: 5,
          total_value: 100,
          weighted_avg_unit_cost: 20,
          effective_alert_threshold: 5,
          is_low_stock: false,
          next_expiry_date: null,
        },
      ]);
    }
    if (path.endsWith('/rest/v1/products')) {
      return json([{ id: 'prod-xss', alert_threshold: null }]);
    }
    if (path.endsWith('/rest/v1/stock_entries')) {
      return json([
        {
          id: 'entry-xss',
          product_id: 'prod-xss',
          quantity_initial: 10,
          quantity_remaining: 5,
          unit_cost: 20,
          total_cost: 200,
          purchased_at: now,
          expires_at: null,
          note: XSS_NOTE,
          voided_at: null,
          created_by: adminId,
          created_at: now,
          products: {
            name: XSS_PRODUCT_NAME,
            unit: 'kg',
            tracks_expiry: false,
            categories: { name: 'Ingredientes' },
          },
        },
      ]);
    }
    if (path.endsWith('/rest/v1/stock_movements')) {
      return json([
        {
          id: 'mov-xss',
          entry_id: 'entry-xss',
          product_id: 'prod-xss',
          quantity: 5,
          reason: 'uso',
          unit_cost_snapshot: 20,
          moved_at: now,
          note: XSS_NOTE,
          reversed_of: null,
          created_by: adminId,
          created_at: now,
          products: { name: XSS_PRODUCT_NAME, unit: 'kg' },
        },
      ]);
    }
    if (path.endsWith('/rest/v1/audit_log')) {
      return json([
        {
          id: 1,
          user_id: adminId,
          action: 'INSERT',
          table_name: 'products',
          record_id: 'prod-xss',
          old_data: null,
          new_data: { name: XSS_PRODUCT_NAME, note: XSS_NOTE },
          created_at: now,
        },
      ]);
    }
    if (path.endsWith('/rest/v1/rpc/get_cost_balance')) {
      return json({
        period: { start_date: '2026-12-15', end_date: '2026-12-21' },
        summary: {
          opening_balance: 0,
          purchases: 200,
          consumption: 100,
          losses: 0,
          closing_balance: 100,
        },
        daily: [{ date: '2026-12-21', purchases: 200, consumption: 100, losses: 0 }],
        by_category: [
          {
            category_id: 'cat-1',
            category_name: 'Ingredientes',
            purchases: 200,
            consumption: 100,
            losses: 0,
          },
        ],
        by_product: [
          {
            product_id: 'prod-xss',
            product_name: XSS_PRODUCT_NAME,
            category_id: 'cat-1',
            category_name: 'Ingredientes',
            unit: 'kg',
            quantity_purchased: 10,
            value_purchased: 200,
            quantity_consumed: 5,
            value_consumed: 100,
            quantity_losses: 0,
            value_losses: 0,
            closing_quantity: 5,
            closing_value: 100,
            consumed_percent: 50,
          },
        ],
      });
    }
    return json([]);
  });
}

test('XSS: payloads em nome de produto e observações nunca executam em nenhuma tela', async ({
  page,
}) => {
  await setupXssMock(page);
  let dialogTriggered = false;
  page.on('dialog', async (dialog) => {
    dialogTriggered = true;
    await dialog.dismiss();
  });

  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-segura-123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();

  const routes = ['/produtos', '/entrada', '/entradas', '/baixa', '/baixas', '/configuracoes'];
  for (const path of routes) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const xssGlobal = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss);
    expect(xssGlobal).toBeUndefined();
    expect(dialogTriggered).toBe(false);
  }

  // Confirma que /produtos exibe o texto literal escapado
  await page.goto('/produtos');
  await expect(page.getByText(XSS_PRODUCT_NAME)).toBeVisible();

  // Confirma que /relatorios exibe o texto literal escapado sem executar
  await page.goto('/relatorios');
  await page.getByRole('button', { name: 'Gerar relatório' }).click();
  await expect(page.getByText(XSS_PRODUCT_NAME).first()).toBeVisible();
  const xssAfterReport = await page.evaluate(
    () => (window as unknown as { __xss?: number }).__xss,
  );
  expect(xssAfterReport).toBeUndefined();
  expect(dialogTriggered).toBe(false);
});
