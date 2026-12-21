import { describe, expect, it, vi } from 'vitest';
import {
  createStockExitEngine,
  type StockExitGateway,
  type StockMovementRow,
} from '@/features/stock/domain/exitEngine';

function makeMovement(overrides: Partial<StockMovementRow>): StockMovementRow {
  return {
    id: 'mov-1',
    entry_id: 'entry-1',
    product_id: 'prod-1',
    quantity: 1,
    reason: 'uso',
    unit_cost_snapshot: 10,
    moved_at: '2026-12-20T15:00:00Z',
    note: null,
    reversed_of: null,
    created_by: 'admin-1',
    created_at: '2026-12-20T15:00:00Z',
    ...overrides,
  };
}

describe('exitEngine', () => {
  it('agrega quantidade e custo quando uma baixa consome múltiplos lotes', async () => {
    const gateway: StockExitGateway = {
      registerExit: vi.fn().mockResolvedValue([
        makeMovement({ id: 'mov-1', entry_id: 'e-1', quantity: 1, unit_cost_snapshot: 20 }),
        makeMovement({ id: 'mov-2', entry_id: 'e-2', quantity: 2.5, unit_cost_snapshot: 30 }),
      ]),
      reverseMovement: vi.fn(),
    };

    const engine = createStockExitEngine(gateway);
    const result = await engine.executeExit({
      productId: 'prod-1',
      quantity: 3.5,
      reason: 'uso',
      source: 'manual',
    });

    expect(result.batchesAffected).toBe(2);
    expect(result.totalQuantity).toBe(3.5);
    expect(result.totalCost).toBe(95);
    expect(gateway.registerExit).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'manual', productId: 'prod-1', quantity: 3.5 }),
    );
  });

  it('propaga exatamente a mensagem do banco quando falta estoque', async () => {
    const gateway: StockExitGateway = {
      registerExit: vi.fn().mockRejectedValue(new Error('Só há 4 kg em estoque.')),
      reverseMovement: vi.fn(),
    };

    const engine = createStockExitEngine(gateway);
    await expect(
      engine.executeExit({ productId: 'prod-1', quantity: 10, reason: 'uso' }),
    ).rejects.toThrow('Só há 4 kg em estoque.');
  });

  it('suporta estorno em grupo para o botão desfazer imediato', async () => {
    const reverseMovement = vi
      .fn()
      .mockImplementation(async (id: string) =>
        makeMovement({ id: `rev-${id}`, reversed_of: id, quantity: -1 }),
      );

    const engine = createStockExitEngine({
      registerExit: vi.fn(),
      reverseMovement,
    });

    const reversals = await engine.reverseExitGroup(['mov-1', 'mov-2'], 'desfeito');
    expect(reversals).toHaveLength(2);
    expect(reverseMovement).toHaveBeenNthCalledWith(1, 'mov-1', 'desfeito');
    expect(reverseMovement).toHaveBeenNthCalledWith(2, 'mov-2', 'desfeito');
  });

  it('permite execução em lote (ponto de extensão para receitas futuras)', async () => {
    const registerExit = vi
      .fn()
      .mockImplementation(async (cmd: { productId: string; quantity: number }) => [
        makeMovement({ product_id: cmd.productId, quantity: cmd.quantity, unit_cost_snapshot: 10 }),
      ]);

    const engine = createStockExitEngine({
      registerExit,
      reverseMovement: vi.fn(),
    });

    const results = await engine.executeBatchExit([
      { productId: 'prod-queijo', quantity: 0.3, reason: 'uso', source: 'recipe' },
      { productId: 'prod-molho', quantity: 0.1, reason: 'uso', source: 'recipe' },
    ]);

    expect(results).toHaveLength(2);
    expect(registerExit).toHaveBeenCalledTimes(2);
  });
});
