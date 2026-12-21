import type { Tables } from '@/features/shared/types/database.types';
import type { MovementReason } from '@/features/stock/schemas/exitSchemas';

export type StockMovementRow = Tables<'stock_movements'>;

/**
 * Origem da baixa de estoque.
 * "manual" é usada pela tela "Dar baixa" (Fase 4).
 * "recipe" está reservada para futura baixa automática por receita/pizza
 * sem necessidade de reescrever as telas ou a integração com o banco.
 */
export type ExitSource = 'manual' | 'recipe';

export interface ExitCommand {
  productId: string;
  quantity: number;
  reason: MovementReason;
  note?: string | null;
  source?: ExitSource;
}

export interface ExitExecutionResult {
  movements: StockMovementRow[];
  totalQuantity: number;
  totalCost: number;
  batchesAffected: number;
}

export interface StockExitGateway {
  registerExit(command: ExitCommand): Promise<StockMovementRow[]>;
  reverseMovement(movementId: string, note?: string | null): Promise<StockMovementRow>;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export interface StockExitEngine {
  executeExit(command: ExitCommand): Promise<ExitExecutionResult>;
  executeBatchExit(commands: ExitCommand[]): Promise<ExitExecutionResult[]>;
  reverseExit(movementId: string, note?: string | null): Promise<StockMovementRow>;
  reverseExitGroup(movementIds: string[], note?: string | null): Promise<StockMovementRow[]>;
}

export function createStockExitEngine(gateway: StockExitGateway): StockExitEngine {
  const executeExit = async (command: ExitCommand): Promise<ExitExecutionResult> => {
    if (!command.productId.trim()) {
      throw new Error('Escolha um produto.');
    }
    if (!Number.isFinite(command.quantity) || command.quantity <= 0) {
      throw new Error('A quantidade da baixa deve ser maior que zero.');
    }

    const movements = await gateway.registerExit({
      ...command,
      source: command.source ?? 'manual',
    });

    const totalQuantity = roundTo(
      movements.reduce((sum, item) => sum + Number(item.quantity), 0),
      3,
    );
    const totalCost = roundTo(
      movements.reduce(
        (sum, item) => sum + Number(item.quantity) * Number(item.unit_cost_snapshot),
        0,
      ),
      2,
    );

    return {
      movements,
      totalQuantity,
      totalCost,
      batchesAffected: movements.length,
    };
  };

  /**
   * Ponto de extensão para futura baixa automática por ficha técnica/receita:
   * executa múltiplas baixas de ingredientes de forma sequencial através do mesmo gateway.
   */
  const executeBatchExit = async (commands: ExitCommand[]): Promise<ExitExecutionResult[]> => {
    const results: ExitExecutionResult[] = [];
    for (const command of commands) {
      results.push(await executeExit(command));
    }
    return results;
  };

  const reverseExit = async (
    movementId: string,
    note?: string | null,
  ): Promise<StockMovementRow> => {
    if (!movementId.trim()) {
      throw new Error('Movimentação inválida.');
    }
    return gateway.reverseMovement(movementId, note ?? null);
  };

  const reverseExitGroup = async (
    movementIds: string[],
    note?: string | null,
  ): Promise<StockMovementRow[]> => {
    const reversals: StockMovementRow[] = [];
    for (const movementId of movementIds) {
      reversals.push(await reverseExit(movementId, note));
    }
    return reversals;
  };

  return {
    executeExit,
    executeBatchExit,
    reverseExit,
    reverseExitGroup,
  };
}
