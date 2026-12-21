import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarClock,
  FolderKanban,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Power,
  Search,
} from 'lucide-react';
import {
  useCategories,
  useProductsWithStock,
  useToggleProductActive,
} from '@/features/products/hooks/useProducts';
import type { ProductWithStock } from '@/features/products/services/productsService';
import { ProductFormModal } from '@/features/products/components/ProductFormModal';
import { CategoryManagerModal } from '@/features/products/components/CategoryManagerModal';
import { formatBRL, formatQuantity } from '@/features/shared/lib/format';
import { Alert } from '@/features/shared/components/ui/Alert';
import { Badge } from '@/features/shared/components/ui/Badge';
import { Button } from '@/features/shared/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/features/shared/components/ui/Card';
import { ConfirmDialog } from '@/features/shared/components/ui/ConfirmDialog';
import { Input } from '@/features/shared/components/ui/Input';
import { Select } from '@/features/shared/components/ui/Select';

export function ProductsPage() {
  const categoriesQuery = useCategories();
  const productsQuery = useProductsWithStock();
  const toggleProductActive = useToggleProductActive();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showInactive, setShowInactive] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductWithStock | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<ProductWithStock | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((item) => {
      if (!showInactive && !item.active) return false;
      if (categoryFilter && item.category_id !== categoryFilter) return false;
      if (query) {
        const matchesName = item.product_name.toLowerCase().includes(query);
        const matchesCat = item.category_name.toLowerCase().includes(query);
        if (!matchesName && !matchesCat) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, showInactive]);

  const openNewProduct = () => {
    setEditingProduct(null);
    setProductModalOpen(true);
  };

  const openEditProduct = (product: ProductWithStock) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    setActionError(null);
    try {
      await toggleProductActive.mutateAsync({
        id: toggleTarget.product_id,
        active: !toggleTarget.active,
      });
      setToggleTarget(null);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Não foi possível alterar o status do produto.',
      );
      setToggleTarget(null);
    }
  };

  const isLoading = categoriesQuery.isLoading || productsQuery.isLoading;
  const loadError = categoriesQuery.error || productsQuery.error;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Produtos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Veja o estoque atual e cadastre os itens da pizzaria.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCategoryModalOpen(true)} className="flex-1 sm:flex-initial">
            <FolderKanban className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Categorias</span>
          </Button>
          <Button onClick={openNewProduct} className="flex-1 sm:flex-initial">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Novo produto</span>
          </Button>
        </div>
      </div>

      {loadError && (
        <Alert variant="destructive" role="alert">
          {loadError instanceof Error
            ? loadError.message
            : 'Não foi possível carregar os produtos.'}
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive" role="alert">
          {actionError}
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-3 pt-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar produto..."
                aria-label="Buscar produto"
                className="pl-10"
              />
            </div>

            <Select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filtrar por categoria"
            >
              <option value="">Todas as categorias</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {!category.active ? ' (inativa)' : ''}
                </option>
              ))}
            </Select>
          </div>

          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(event) => setShowInactive(event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Mostrar produtos desativados</span>
          </label>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Carregando produtos...
          </CardContent>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <CardHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-primary">
              <Package className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle>Nenhum produto ainda. Cadastre o primeiro</CardTitle>
            <CardDescription>
              Cadastre ingredientes, bebidas, embalagens e itens de limpeza para começar o controle.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={openNewProduct}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Cadastrar primeiro produto</span>
            </Button>
          </CardContent>
        </Card>
      ) : filteredProducts.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhum produto encontrado com esses filtros.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((product) => (
            <Card key={product.product_id} className={!product.active ? 'opacity-70' : undefined}>
              <CardContent className="space-y-3 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold leading-snug text-foreground">
                        {product.product_name}
                      </h2>
                      <Badge variant="muted">{product.category_name}</Badge>
                      {!product.active && <Badge variant="muted">Desativado</Badge>}
                      {product.active && product.is_low_stock && (
                        <Badge variant="warning">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Estoque baixo
                        </Badge>
                      )}
                      {product.tracks_expiry && (
                        <Badge variant="default">
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                          Validade
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                      <p className="text-muted-foreground">
                        Estoque:{' '}
                        <span className="font-bold text-foreground">
                          {formatQuantity(product.total_quantity, product.unit)}
                        </span>
                      </p>
                      <p className="text-muted-foreground">
                        Valor:{' '}
                        <span className="font-bold text-foreground">
                          {formatBRL(product.total_value)}
                        </span>
                      </p>
                      {product.effective_alert_threshold !== null && (
                        <p className="text-muted-foreground">
                          Alerta &lt;{' '}
                          <span className="font-semibold text-foreground">
                            {formatQuantity(product.effective_alert_threshold, product.unit)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {product.active && (
                      <Link
                        to={`/entrada?produto=${product.product_id}`}
                        className="flex-1 sm:flex-initial"
                      >
                        <Button variant="outline" size="sm" className="w-full">
                          <PackagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Dar entrada</span>
                        </Button>
                      </Link>
                    )}
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => openEditProduct(product)}
                      aria-label={`Editar ${product.product_name}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setToggleTarget(product)}
                      aria-label={
                        product.active
                          ? `Desativar ${product.product_name}`
                          : `Reativar ${product.product_name}`
                      }
                    >
                      <Power className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ProductFormModal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        categories={categories}
        product={editingProduct}
      />

      <CategoryManagerModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        categories={categories}
      />

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleConfirmToggle}
        title={toggleTarget?.active ? 'Desativar produto?' : 'Reativar produto?'}
        description={
          toggleTarget?.active
            ? `"${toggleTarget.product_name}" não será apagado. Todo o histórico continua salvo, mas ele deixará de aparecer para novas entradas e baixas.`
            : `"${toggleTarget?.product_name ?? ''}" voltará a aparecer para novas entradas e baixas.`
        }
        confirmLabel={toggleTarget?.active ? 'Desativar' : 'Reativar'}
        variant={toggleTarget?.active ? 'destructive' : 'default'}
        isPending={toggleProductActive.isPending}
      />
    </div>
  );
}
