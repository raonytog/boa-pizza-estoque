import { expect, test, type Page } from '@playwright/test';

interface MockCategory {
  id: string;
  name: string;
  default_alert_threshold: number | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

interface MockProduct {
  id: string;
  name: string;
  category_id: string;
  unit: 'kg' | 'l' | 'unidade';
  tracks_expiry: boolean;
  alert_threshold: number | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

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

async function setupMockSupabase(page: Page) {
  const adminId = '9374e90d-6a15-4fb3-a600-d2e8b339f904';
  const adminEmail = 'admin@example.com';
  const now = new Date().toISOString();

  const categories: MockCategory[] = [
    {
      id: 'cat-ing',
      name: 'Ingredientes',
      default_alert_threshold: 5,
      active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'cat-beb',
      name: 'Bebidas',
      default_alert_threshold: 2,
      active: true,
      created_at: now,
      updated_at: now,
    },
  ];

  const products: MockProduct[] = [];
  const entries: MockEntry[] = [];

  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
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
        user: {
          id: adminId,
          email: adminEmail,
          aud: 'authenticated',
          role: 'authenticated',
        },
      });
    }

    if (path.endsWith('/auth/v1/logout')) {
      return json({});
    }

    if (path.endsWith('/rest/v1/authorized_users')) {
      return json({ user_id: adminId });
    }

    if (path.endsWith('/rest/v1/app_settings')) {
      return json({ expiry_alert_days: 7 });
    }

    if (path.endsWith('/rest/v1/categories')) {
      if (method === 'GET') {
        return json(categories);
      }
      if (method === 'POST') {
        const body = req.postDataJSON() as Partial<MockCategory>;
        const created: MockCategory = {
          id: `cat-${categories.length + 1}`,
          name: body.name ?? '',
          default_alert_threshold: body.default_alert_threshold ?? null,
          active: true,
          created_at: now,
          updated_at: now,
        };
        categories.push(created);
        return json(created, 201);
      }
    }

    if (path.endsWith('/rest/v1/v_product_stock')) {
      const rows = products.map((product) => {
        const category = categories.find((c) => c.id === product.category_id);
        const activeEntries = entries.filter(
          (e) => e.product_id === product.id && !e.voided_at && e.quantity_remaining > 0,
        );
        const totalQty = activeEntries.reduce((sum, e) => sum + e.quantity_remaining, 0);
        const totalVal = activeEntries.reduce(
          (sum, e) => sum + e.quantity_remaining * e.unit_cost,
          0,
        );
        const effectiveThreshold =
          product.alert_threshold ?? category?.default_alert_threshold ?? null;
        return {
          product_id: product.id,
          product_name: product.name,
          category_id: product.category_id,
          category_name: category?.name ?? '',
          unit: product.unit,
          tracks_expiry: product.tracks_expiry,
          active: product.active,
          total_quantity: totalQty,
          total_value: Math.round(totalVal * 100) / 100,
          weighted_avg_unit_cost: totalQty > 0 ? totalVal / totalQty : 0,
          effective_alert_threshold: effectiveThreshold,
          is_low_stock: effectiveThreshold !== null && totalQty < effectiveThreshold,
          next_expiry_date: activeEntries[0]?.expires_at ?? null,
        };
      });
      return json(rows);
    }

    if (path.endsWith('/rest/v1/products')) {
      if (method === 'GET') {
        return json(products.map((p) => ({ id: p.id, alert_threshold: p.alert_threshold })));
      }
      if (method === 'POST') {
        const body = req.postDataJSON() as Partial<MockProduct>;
        const created: MockProduct = {
          id: `prod-${products.length + 1}`,
          name: body.name ?? '',
          category_id: body.category_id ?? '',
          unit: body.unit ?? 'kg',
          tracks_expiry: Boolean(body.tracks_expiry),
          alert_threshold: body.alert_threshold ?? null,
          active: true,
          created_at: now,
          updated_at: now,
        };
        products.push(created);
        return json(created, 201);
      }
    }

    if (path.endsWith('/rest/v1/stock_entries')) {
      if (method === 'GET') {
        const rows = entries.map((entry) => {
          const product = products.find((p) => p.id === entry.product_id);
          const category = categories.find((c) => c.id === product?.category_id);
          return {
            ...entry,
            products: product
              ? {
                  name: product.name,
                  unit: product.unit,
                  tracks_expiry: product.tracks_expiry,
                  categories: category ? { name: category.name } : null,
                }
              : null,
          };
        });
        return json(rows);
      }
      if (method === 'POST') {
        const body = req.postDataJSON() as Partial<MockEntry>;
        const created: MockEntry = {
          id: `entry-${entries.length + 1}`,
          product_id: body.product_id ?? '',
          quantity_initial: Number(body.quantity_initial ?? 0),
          quantity_remaining: Number(body.quantity_remaining ?? 0),
          unit_cost: Number(body.unit_cost ?? 0),
          total_cost: Number(body.total_cost ?? 0),
          purchased_at: body.purchased_at ?? now,
          expires_at: body.expires_at ?? null,
          note: body.note ?? null,
          voided_at: null,
          created_by: adminId,
          created_at: now,
        };
        entries.push(created);
        return json(created, 201);
      }
    }

    if (path.endsWith('/rest/v1/rpc/void_entry')) {
      const body = req.postDataJSON() as { p_entry_id: string; p_note?: string };
      const target = entries.find((e) => e.id === body.p_entry_id);
      if (!target) {
        return json({ message: 'Entrada de estoque não encontrada.' }, 404);
      }
      target.voided_at = new Date().toISOString();
      target.quantity_remaining = 0;
      if (body.p_note) {
        target.note = body.p_note;
      }
      return json(target);
    }

    return json([]);
  });
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 1;
  });
  expect(overflow).toBe(false);
}

test('fluxo completo em 360px: cadastrar produto, dar entrada, ver lote e anular', async ({
  page,
}) => {
  await setupMockSupabase(page);

  await page.goto('/login');
  await expectNoHorizontalOverflow(page);

  await page.getByLabel('E-mail', { exact: true }).fill('admin@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('senha-segura-123');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page.getByRole('heading', { name: 'Início' })).toBeVisible();

  // Navega para Produtos pela barra inferior mobile
  await page.getByRole('link', { name: 'Produtos', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible();
  await expect(page.getByText('Nenhum produto ainda. Cadastre o primeiro')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Cadastra uma nova categoria
  await page.getByRole('button', { name: 'Categorias' }).click();
  await page.getByLabel('Nome da categoria').fill('Sobremesas');
  await page.getByRole('button', { name: 'Adicionar categoria' }).click();
  await expect(page.getByRole('dialog').getByText('Sobremesas')).toBeVisible();
  await page.getByRole('button', { name: 'Fechar janela' }).click();

  // Abre Novo produto, testa validação e sugestão automática de litro para Bebidas
  await page.getByRole('button', { name: 'Novo produto' }).click();
  await page.getByRole('button', { name: 'Cadastrar produto' }).click();
  await expect(page.getByText('Informe o nome do produto.')).toBeVisible();

  await page.getByLabel('Nome do produto').fill('Suco de Laranja Natural');
  await page.getByLabel('Categoria', { exact: true }).selectOption({ label: 'Bebidas' });
  await expect(page.getByRole('radio', { name: /Litro/i })).toHaveAttribute('aria-checked', 'true');

  await page.getByLabel(/Tem validade/i).check();
  await page.getByLabel(/Avisar quando tiver menos de/i).fill('4');
  await page.getByRole('button', { name: 'Cadastrar produto' }).click();

  await expect(page.getByRole('heading', { name: 'Suco de Laranja Natural' })).toBeVisible();
  await expect(page.getByText('0 L', { exact: true })).toBeVisible();

  // Dá entrada a partir do atalho do produto
  await page.getByRole('button', { name: 'Dar entrada' }).click();
  await expect(page.getByRole('heading', { name: 'Entrada de mercadoria' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByLabel(/Quantidade comprada/i).fill('10');
  await page.getByLabel(/Valor total pago/i).fill('85,00');
  await expect(page.getByLabel(/Preço por L/i)).toHaveValue('8,5');

  // Validação: produto exige validade
  await page.getByRole('button', { name: 'Confirmar entrada' }).click();
  await expect(
    page.getByText('Data de validade é obrigatória para este produto.'),
  ).toBeVisible();

  await page.getByLabel(/Validade/i).fill('2026-12-30');
  await page.getByLabel(/Observação/i).fill('Compra feira');
  await page.getByRole('button', { name: 'Confirmar entrada' }).click();

  await expect(page.getByText('Entrada registrada com sucesso!')).toBeVisible();
  await expect(page.getByText('R$ 85,00')).toBeVisible();

  // Vai para lista de lotes (Entradas)
  await page.getByRole('link', { name: 'Ver lotes registrados' }).click();
  await expect(page.getByRole('heading', { name: 'Entradas (Lotes)' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expect(page.getByRole('heading', { name: 'Suco de Laranja Natural' })).toBeVisible();
  await expect(page.getByText('Consumido: 0 L (0%)')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');

  // Anula a entrada não consumida
  await page.getByRole('button', { name: 'Anular entrada' }).click();
  await page.getByLabel(/Motivo da anulação/i).fill('teste e2e');
  await page.getByRole('button', { name: 'Confirmar anulação' }).click();

  await page.getByLabel('Mostrar entradas anuladas').check();
  await expect(page.getByText('Anulada', { exact: true })).toBeVisible();
});
