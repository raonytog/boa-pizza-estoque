import { expect, test, type Page } from '@playwright/test';

interface MockEntry {
  id: string;
  product_id: string;
  quantity_initial: number;
  quantity_remaining: number;
  unit_cost: number;
  total_cost: number;
  purchased_at: string;
  expires_at: string | null;
  note: string | null;
  voided_at: string | null;
  created_by: string;
  created_at: string;
}

interface MockMovement {
  id: string;
  entry_id: string;
  product_id: string;
  quantity: number;
  reason: 'uso' | 'vencimento_descarte' | 'outro';
  unit_cost_snapshot: number;
  moved_at: string;
  note: string | null;
  reversed_of: string | null;
  created_by: string;
  created_at: string;
}

async function setupPhase4Mock(page: Page) {
  const adminId = '9374e90d-6a15-4fb3-a600-d2e8b339f904';
  const adminEmail = 'admin@example.com';
  const now = new Date().toISOString();

  // Calcula data daqui a 3 dias em America/Sao_Paulo para disparar alerta de validade
  const todaySP = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [ty, tm, td] = todaySP.split('-').map(Number);
  const expiresSoon = new Date(Date.UTC(ty, tm - 1, td + 3)).toISOString().slice(0, 10);

  const product = {
    id: 'prod-queijo',
    name: 'Queijo Mussarela',
    category_id: 'cat-ing',
    category_name: 'Ingredientes',
    unit: 'kg' as const,
    tracks_expiry: true,
    alert_threshold: 6,
    active: true,
  };

  const entries: MockEntry[] = [
    {
      id: 'entry-1',
      product_id: product.id,
      quantity_initial: 10,
      quantity_remaining: 10,
      unit_cost: 30,
      total_cost: 300,
      purchased_at: now,
      expires_at: expiresSoon,
      note: 'Lote inicial',
      voided_at: null,
      created_by: adminId,
      created_at: now,
    },
  ];

  const movements: MockMovement[] = [];

  const getStockRow = () => {
    const active = entries.filter((e) => !e.voided_at && e.quantity_remaining > 0);
    const totalQty = active.reduce((s, e) => s + e.quantity_remaining, 0);
    const totalVal = active.reduce((s, e) => s + e.quantity_remaining * e.unit_cost, 0);
    return {
      product_id: product.id,
      product_name: product.name,
      category_id: product.category_id,
      category_name: product.category_name,
      unit: product.unit,
      tracks_expiry: product.tracks_expiry,
      active: product.active,
      total_quantity: Math.round(totalQty * 1000) / 1000,
      total_value: Math.round(totalVal * 100) / 100,
      weighted_avg_unit_cost: totalQty > 0 ? totalVal / totalQty : 0,
      effective_alert_threshold: product.alert_threshold,
      is_low_stock: totalQty < product.alert_threshold,
      next_expiry_date: active[0]?.expires_at ?? null,
    };
  };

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

    if (path.endsWith('/auth/v1/logout')) return json({});
    if (path.endsWith('/rest/v1/authorized_users')) return json({ user_id: adminId });
    if (path.endsWith('/rest/v1/app_settings')) return json({ expiry_alert_days: 7 });

    if (path.endsWith('/rest/v1/v_product_stock')) {
      return json([getStockRow()]);
    }

    if (path.endsWith('/rest/v1/products')) {
      return json([{ id: product.id, alert_threshold: product.alert_threshold }]);
    }

    if (path.endsWith('/rest/v1/v_low_stock_alerts')) {
      const row = getStockRow();
      return json(row.is_low_stock ? [row] : []);
    }

    if (path.endsWith('/rest/v1/v_expiring_batches')) {
      const active = entries.filter((e) => !e.voided_at && e.quantity_remaining > 0 && e.expires_at);
      return json(
        active.map((e) => ({
          entry_id: e.id,
          product_id: product.id,
          product_name: product.name,
          category_name: product.category_name,
          unit: product.unit,
          quantity_initial: e.quantity_initial,
          quantity_remaining: e.quantity_remaining,
          unit_cost: e.unit_cost,
          remaining_value: e.quantity_remaining * e.unit_cost,
          purchased_at: e.purchased_at,
          expires_at: e.expires_at,
          days_until_expiry: 3,
          status: 'vencendo',
        })),
      );
    }

    if (path.endsWith('/rest/v1/stock_entries')) {
      return json(
        entries.map((e) => ({
          ...e,
          products: {
            name: product.name,
            unit: product.unit,
            tracks_expiry: product.tracks_expiry,
            categories: { name: product.category_name },
          },
        })),
      );
    }

    if (path.endsWith('/rest/v1/stock_movements') && method === 'GET') {
      const reasonFilter = url.searchParams.get('reason');
      const productFilter = url.searchParams.get('product_id');
      let list = [...movements].reverse();
      if (reasonFilter?.startsWith('eq.')) {
        const expected = reasonFilter.slice(3);
        list = list.filter((m) => m.reason === expected);
      }
      if (productFilter?.startsWith('eq.')) {
        const expected = productFilter.slice(3);
        list = list.filter((m) => m.product_id === expected);
      }
      return json(
        list.map((m) => ({
          ...m,
          products: { name: product.name, unit: product.unit },
        })),
      );
    }

    if (path.endsWith('/rest/v1/rpc/register_exit')) {
      const body = req.postDataJSON() as {
        p_product_id: string;
        p_quantity: number;
        p_reason: MockMovement['reason'];
        p_note?: string;
      };
      const row = getStockRow();
      if (body.p_quantity > row.total_quantity) {
        return json(
          { message: `Só há ${row.total_quantity} kg em estoque.` },
          400,
        );
      }
      entries[0].quantity_remaining =
        Math.round((entries[0].quantity_remaining - body.p_quantity) * 1000) / 1000;
      const mov: MockMovement = {
        id: `mov-${movements.length + 1}`,
        entry_id: entries[0].id,
        product_id: body.p_product_id,
        quantity: body.p_quantity,
        reason: body.p_reason,
        unit_cost_snapshot: entries[0].unit_cost,
        moved_at: new Date().toISOString(),
        note: body.p_note ?? null,
        reversed_of: null,
        created_by: adminId,
        created_at: new Date().toISOString(),
      };
      movements.push(mov);
      return json([mov]);
    }

    if (path.endsWith('/rest/v1/rpc/reverse_movement')) {
      const body = req.postDataJSON() as { p_movement_id: string; p_note?: string };
      const orig = movements.find((m) => m.id === body.p_movement_id);
      if (!orig) {
        return json({ message: 'Movimentação não encontrada.' }, 404);
      }
      entries[0].quantity_remaining =
        Math.round((entries[0].quantity_remaining + orig.quantity) * 1000) / 1000;
      const rev: MockMovement = {
        id: `mov-${movements.length + 1}`,
        entry_id: orig.entry_id,
        product_id: orig.product_id,
        quantity: -orig.quantity,
        reason: orig.reason,
        unit_cost_snapshot: orig.unit_cost_snapshot,
        moved_at: new Date().toISOString(),
        note: body.p_note ?? 'Estorno',
        reversed_of: orig.id,
        created_by: adminId,
        created_at: new Date().toISOString(),
      };
      movements.push(rev);
      return json(rev);
    }

    return json([]);
  });
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
}

test('fluxo completo Fase 4 em 360px: baixa, bloqueio sem saldo, alertas e estorno', async ({
  page,
}) => {
  await setupPhase4Mock(page);

  await page.goto('/login');
  await page.getByLabel('E-mail', { exact: true }).fill('admin@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-segura-123');
  await page.getByRole('button', { name: 'Entrar' }).click();

  // Painel inicial: valor R$ 300,00, alerta de validade visível, sem alerta de estoque baixo (10 >= 6)
  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();
  await expect(page.getByText('R$ 300,00')).toBeVisible();
  await expect(page.getByText('Tudo certo! Nenhum item abaixo do limite.')).toBeVisible();
  await expect(page.getByText('Vence em 3d')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Clicar no lote vencendo leva direto para /entradas filtrado pelo produto
  await page.getByRole('link', { name: /Queijo Mussarela.*Vence em 3d/i }).click();
  await expect(page).toHaveURL(/\/entradas\?busca=Queijo%20Mussarela/);

  // Vai para Dar baixa
  await page.getByRole('link', { name: 'Baixa', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dar baixa' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('radio', { name: /Queijo Mussarela/i }).click();
  await expect(page.getByText('10 kg', { exact: true }).first()).toBeVisible();

  // 1) Tenta baixar mais que o estoque -> mostra mensagem do banco
  await page.getByLabel(/Quantidade a baixar/i).fill('15');
  await page.getByRole('button', { name: 'Confirmar baixa' }).click();
  await expect(page.getByText('Só há 10 kg em estoque.')).toBeVisible();

  // 2) Baixa 4 kg -> fica exatamente 6 kg (igual ao limite 6) -> SEM alerta de estoque baixo
  await page.getByLabel(/Quantidade a baixar/i).fill('4');
  await page.getByRole('button', { name: 'Confirmar baixa' }).click();
  await expect(page.getByText('Baixa registrada!')).toBeVisible();

  await page.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(page.getByText('Tudo certo! Nenhum item abaixo do limite.')).toBeVisible();

  // 3) Baixa mais 1 kg -> fica 5 kg (< 6) -> alerta de estoque baixo aparece!
  await page.getByRole('link', { name: 'Baixa', exact: true }).click();
  await page.getByRole('radio', { name: /Queijo Mussarela/i }).click();
  await page.getByLabel(/Quantidade a baixar/i).fill('1');
  await page.getByRole('radio', { name: /Vencimento \/ descarte/i }).click();
  await page.getByRole('button', { name: 'Confirmar baixa' }).click();
  await expect(page.getByText('Baixa registrada!')).toBeVisible();

  // Desfaz logo após usando o botão imediato de estorno
  await page.getByRole('button', { name: /Desfazer baixa/i }).click();
  await expect(page.getByText('Baixa desfeita!')).toBeVisible();

  // Lança novamente 1 kg para testar o alerta no painel e o estorno pelo histórico
  await page.getByRole('button', { name: 'Nova baixa' }).click();
  await page.getByRole('radio', { name: /Queijo Mussarela/i }).click();
  await page.getByLabel(/Quantidade a baixar/i).fill('1');
  await page.getByRole('button', { name: 'Confirmar baixa' }).click();
  await expect(page.getByText('Baixa registrada!')).toBeVisible();

  await page.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(page.getByText(/Saldo: 5 kg.*Limite: 6 kg/i)).toBeVisible();

  // Clicar no alerta de estoque baixo leva direto para /entrada?produto=...
  await page.getByRole('link', { name: /Queijo Mussarela.*Saldo: 5 kg/i }).click();
  await expect(page).toHaveURL(/\/entrada\?produto=prod-queijo/);

  // Histórico de baixas: estorna a baixa de 1 kg e o alerta desaparece
  await page.getByRole('link', { name: 'Baixa', exact: true }).click();
  await page.getByRole('link', { name: 'Histórico' }).click();
  await expect(page.getByRole('heading', { name: 'Histórico de baixas' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Estornar' }).first().click();
  await page.getByRole('button', { name: 'Confirmar estorno' }).click();
  await expect(page.getByText('Estornada', { exact: true }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Início', exact: true }).click();
  await expect(page.getByText('Tudo certo! Nenhum item abaixo do limite.')).toBeVisible();
});
