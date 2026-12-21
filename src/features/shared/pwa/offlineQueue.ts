/**
 * Contrato preparado para futura escrita offline (NÃO ativa na v1).
 *
 * Arquitetura recomendada quando for necessário operar sem internet:
 * 1. Persistir operações pendentes no IndexedDB com `idempotencyKey` (UUID v4).
 * 2. Adicionar coluna `idempotency_key` única em `stock_entries` e `stock_movements`
 *    (e parâmetro opcional em `register_exit`) para evitar duplicidade ao reenviar.
 * 3. Ao voltar a conexão (`online` event / Background Sync API), drenar a fila em ordem
 *    FIFO, tratando conflitos de saldo insuficiente (`"Só há X kg em estoque."`) exibindo
 *    um painel de revisão para o administrador decidir o ajuste.
 */
export type OfflineOperationType = 'stock_entry' | 'stock_exit' | 'reverse_movement';

export interface OfflineOperation {
  id: string;
  idempotencyKey: string;
  type: OfflineOperationType;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface OfflineSyncQueue {
  readonly isEnabled: boolean;
  enqueue(operation: Omit<OfflineOperation, 'id' | 'createdAt' | 'attempts'>): Promise<void>;
  listPending(): Promise<OfflineOperation[]>;
  clear(): Promise<void>;
}

export function createNoopOfflineQueue(): OfflineSyncQueue {
  return {
    isEnabled: false,
    async enqueue() {
      throw new Error('Sem conexão: conecte-se para lançar entradas e baixas');
    },
    async listPending() {
      return [];
    },
    async clear() {
      // Sem estado local na v1
    },
  };
}
