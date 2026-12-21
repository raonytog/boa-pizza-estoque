import { describe, expect, it } from 'vitest';
import { createNoopOfflineQueue } from '@/features/shared/pwa/offlineQueue';

describe('offlineQueue (stub v1)', () => {
  it('mantém escrita offline desabilitada na v1 com mensagem clara', async () => {
    const queue = createNoopOfflineQueue();
    expect(queue.isEnabled).toBe(false);
    expect(await queue.listPending()).toEqual([]);

    await expect(
      queue.enqueue({
        idempotencyKey: 'uuid-1',
        type: 'stock_exit',
        payload: { productId: 'p1', quantity: 1 },
      }),
    ).rejects.toThrow('Sem conexão: conecte-se para lançar entradas e baixas');
  });
});
