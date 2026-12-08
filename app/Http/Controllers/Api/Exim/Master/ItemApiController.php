<?php

namespace App\Http\Controllers\Api\Exim\Master;

use App\Http\Controllers\Controller;
use App\Models\Master\Customs\CustomsReport;
use App\Models\Master\Customs\Facility;
use App\Models\Master\Customs\HsCode;
use App\Models\Master\Material\Brand;
use App\Models\Master\Material\Category;
use App\Models\Master\Material\Classification;
use App\Models\Master\Material\Colour;
use App\Models\Master\Material\GroupScrapItem;
use App\Models\Master\Material\Item;
use App\Models\Master\Material\ItemType;
use App\Models\Master\Material\Specification;
use App\Models\Master\Material\UnitOfMeasurement;
use App\Models\Master\Partner\Origin;
use App\Models\Warehouse\Facility\Warehouse;
use App\Services\AuditLogger;
use App\Services\Inventory\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ItemApiController extends Controller
{
    public function __construct(
        protected InventoryService $inventoryService
    ) {}
    /**
     * Authorize user action on master item based on role and permissions (BE-03).
     */
    protected function authorizeItemAction(Request $request, string $action = 'create'): void
    {
        $user = $this->requireActor($request);

        $hasPerm = $user->hasPermission("master_item.{$action}")
            || $user->hasPermission('master_item.*')
            || $user->isSuperAdmin()
            || $user->isAdmin()
            || in_array($user->role, ['superadmin', 'admin', 'procurement', 'accounting', 'master_item_manager'], true);

        if (! $hasPerm) {
            abort(403, "Forbidden: Your role does not possess 'master_item.{$action}' permission.");
        }
    }
    private function itemRelations(): array
    {
        return [
            'classification',
            'category',
            'facility',
            'defaultWarehouse',
            'warehouse',
            'unitOfMeasurement',
            'smallestUnit',
            'greatestUnit',
            'itemType',
            'origin',
            'brand',
            'colour',
            'style',
            'hsCode',
            'customsReport',
            'groupScrapItem',
            'specification',
            'jobNumber',
            'createdByUser',
            'updatedByUser',
        ];
    }

    public function lookups(): JsonResponse
    {
        return response()->json([
            'data' => [
                'classifications' => Classification::orderBy('name')->get(),
                'categories' => Category::orderBy('name')->get(),
                'facilities' => Facility::orderBy('name')->get(),
                'hs_codes' => HsCode::orderBy('name')->get(),
                'customs_reports' => CustomsReport::orderBy('name')->get(),
                'item_types' => ItemType::orderBy('name')->get(),
                'units_of_measurements' => UnitOfMeasurement::orderBy('name')->get(),
                'brands' => Brand::orderBy('name')->get(),
                'colours' => Colour::orderBy('name')->get(),
                'origins' => Origin::orderBy('name')->get(),
                'group_scrap_items' => GroupScrapItem::orderBy('name')->get(),
                'specifications' => Specification::orderBy('name')->get(),
            ],
        ]);
    }

    private function itemValidationRules(?int $id = null): array
    {
        $isUpdate = $id !== null;
        $req = $isUpdate ? 'nullable' : 'required';

        return [
            'name' => ($isUpdate ? 'sometimes|required' : 'required').'|string|max:255',
            'code' => 'nullable|string|max:45|unique:items,code'.($id ? ','.$id : ''),
            'external_code' => 'nullable|string|max:45',
            'categories_id' => 'nullable|exists:categories,id',
            'classifications_id' => $req.'|exists:classifications,id',
            'facilities_id' => $req.'|exists:facilities,id',
            'warehouses_id' => 'nullable|integer|exists:warehouses,id',
            'warehouse_id' => 'nullable|integer|exists:warehouses,id',
            'default_warehouse_id' => 'nullable|integer|exists:warehouses,id',
            'origins_id' => 'nullable|exists:origins,id',
            'item_types_id' => 'nullable|exists:item_types,id',
            'usage_type' => 'nullable|string|max:30',
            'item_category' => 'nullable|string|max:40',
            'is_production' => 'nullable|boolean',
            'units_of_measurements_id' => $req.'|exists:units_of_measurements,id',
            'smallest_unit_id' => 'nullable|exists:units_of_measurements,id',
            'greatest_unit_id' => 'nullable|exists:units_of_measurements,id',
            'unit_conversion' => 'nullable|numeric',
            'netto' => 'nullable|numeric',
            'size' => 'nullable|string|max:100',
            'dimension_p' => 'nullable|numeric',
            'dimension_l' => 'nullable|numeric',
            'dimension_t' => 'nullable|numeric',
            'colours_id' => 'nullable|exists:colours,id',
            'brands_id' => 'nullable|exists:brands,id',
            'styles_id' => 'nullable|exists:styles,id',
            'customs_reports_id' => 'nullable|exists:customs_reports,id',
            'group_scrap_items_id' => 'nullable|exists:group_scrap_items,id',
            'specifications_id' => 'nullable|exists:specifications,id',
            'hs_code_id' => 'nullable|exists:hs_code,id',
            'job_number_id' => 'nullable|exists:job_number,id',
            'trace_by_lot' => 'nullable|integer',
            'status' => 'nullable|integer',
            'stock' => 'nullable|numeric',
        ];
    }

    /**
     * List master items with rich relations for the Item table & picker modal.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Item::with($this->itemRelations());

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('external_code', 'like', "%{$search}%");
            });
        }

        if ($request->has('status')) {
            $status = $request->query('status');
            if ($status === 'Active' || $status === '1') {
                $query->where('status', 1);
            } elseif ($status === 'Inactive' || $status === '0') {
                $query->where('status', 0);
            }
        }

        if ($request->filled('usage_type')) {
            $query->where('usage_type', Item::normalizeUsageType($request->query('usage_type')));
        } elseif ($request->has('is_production') && $request->query('is_production') !== '') {
            $isProd = filter_var($request->query('is_production'), FILTER_VALIDATE_BOOLEAN);
            $query->where('usage_type', $isProd ? Item::USAGE_PRODUCTION : Item::USAGE_NON_PRODUCTION);
        }

        $filterWarehouseId = $request->query('warehouses_id') ?? $request->query('warehouse_id') ?? $request->query('default_warehouse_id');
        if (! empty($filterWarehouseId)) {
            $query->where('warehouses_id', (int) $filterWarehouseId);
        }

        $perPage = (int) $request->query('per_page', 10);
        $records = $query->latest('id')->paginate($perPage);

        $itemIds = collect($records->items())->pluck('id')->all();
        $warehouseTotals = (! empty($itemIds) && Schema::hasTable('item_warehouse'))
            ? DB::table('item_warehouse')
                ->whereIn('items_id', $itemIds)
                ->groupBy('items_id')
                ->selectRaw('items_id, SUM(quantity) as total_qty')
                ->pluck('total_qty', 'items_id')
            : collect();

        foreach ($records->items() as $item) {
            if ($warehouseTotals->has($item->id)) {
                $item->stock = (float) $warehouseTotals->get($item->id);
            }
        }

        return response()->json([
            'data' => $records->items(),
            'meta' => [
                'current_page' => $records->currentPage(),
                'last_page' => $records->lastPage(),
                'per_page' => $records->perPage(),
                'total' => $records->total(),
            ],
        ]);
    }

    /**
     * Store new master item.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizeItemAction($request, 'create');

        $validated = $request->validate($this->itemValidationRules());

        if (empty($validated['code'])) {
            $nextId = (Item::max('id') ?? 0) + 1;
            $validated['code'] = 'ITM.'.str_pad((string) $nextId, 5, '0', STR_PAD_LEFT);
        }

        if (empty($validated['item_types_id'])) {
            $firstType = ItemType::orderBy('id')->first();
            if (! $firstType) {
                return response()->json(['message' => 'Reference table item_types has no records. Run database seeders first.'], 422);
            }
            $validated['item_types_id'] = $firstType->id;
        }

        $actorId = $this->requireActorId($request);
        $validated['created_by'] = $actorId;
        $validated['updated_by'] = $actorId;
        $validated = $this->normalizeItemClassificationAndWarehouse($request, $validated, true);

        $initialStock = (float) ($validated['stock'] ?? 0);
        $warehouseId = $validated['warehouses_id'] ?? Warehouse::query()->orderBy('id')->value('id');
        $validated['stock'] = 0;

        $item = Item::create($validated);

        if ($initialStock > 0 && $warehouseId) {
            $this->inventoryService->recordStockMovement(
                item: $item,
                warehouseId: (int) $warehouseId,
                movementType: 'IN',
                quantity: $initialStock,
                referenceType: 'INITIAL_STOCK',
                referenceNumber: $item->code,
                userId: $actorId,
                notes: "Initial stock created with Master Item {$item->code}"
            );
            $item->refresh();
        }

        return response()->json([
            'message' => 'Item created successfully',
            'data' => $item->load($this->itemRelations()),
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $item = Item::with($this->itemRelations())->findOrFail($id);

        if (Schema::hasTable('item_warehouse')) {
            $hasPivot = DB::table('item_warehouse')->where('items_id', $item->id)->exists();
            if ($hasPivot) {
                $item->stock = (float) DB::table('item_warehouse')->where('items_id', $item->id)->sum('quantity');
            }
        }

        return response()->json(['data' => $item]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizeItemAction($request, 'update');

        $item = Item::findOrFail($id);

        $validated = $request->validate($this->itemValidationRules($id));

        $actorId = $this->requireActorId($request);
        $validated['updated_by'] = $actorId;
        $validated = $this->normalizeItemClassificationAndWarehouse($request, $validated, false);
        // Prevent raw form edits from desynchronizing stock from warehouse_stocks / item_warehouse
        unset($validated['stock']);

        $item->update($validated);

        if (Schema::hasTable('item_warehouse') && DB::table('item_warehouse')->where('items_id', $item->id)->exists()) {
            $item->stock = (float) DB::table('item_warehouse')->where('items_id', $item->id)->sum('quantity');
            $item->save();
        }

        return response()->json([
            'message' => 'Item updated successfully',
            'data' => $item->load($this->itemRelations()),
        ]);
    }

    public function toggleStatus(Request $request, int $id): JsonResponse
    {
        $this->authorizeItemAction($request, 'update');
        $actorId = $this->requireActorId($request);

        $item = Item::findOrFail($id);
        $item->status = (int) $item->status === 1 ? 0 : 1;
        $item->updated_by = $actorId;
        $item->save();

        return response()->json([
            'message' => 'Item status updated successfully',
            'data' => $item->load($this->itemRelations()),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->authorizeItemAction($request, 'delete');
        $actorId = $this->requireActorId($request);

        $item = Item::findOrFail($id);
        $item->delete();

        AuditLogger::log(
            type: 'ITEM_DELETED',
            old: ['id' => $id, 'code' => $item->code, 'name' => $item->name],
            new: null,
            userId: $actorId
        );

        return response()->json(['message' => 'Item deleted successfully']);
    }

    private function normalizeItemClassificationAndWarehouse(Request $request, array $validated, bool $isCreate): array
    {
        if (array_key_exists('default_warehouse_id', $validated) && ! array_key_exists('warehouses_id', $validated)) {
            $validated['warehouses_id'] = $validated['default_warehouse_id'];
        } elseif (array_key_exists('warehouse_id', $validated) && ! array_key_exists('warehouses_id', $validated)) {
            $validated['warehouses_id'] = $validated['warehouse_id'];
        }
        unset($validated['default_warehouse_id'], $validated['warehouse_id']);

        if ($request->has('usage_type') || $request->has('item_category') || $request->has('is_production')) {
            $isProd = $request->has('is_production') ? $request->boolean('is_production') : null;
            $rawUsage = $validated['usage_type'] ?? $validated['item_category'] ?? null;
            $validated['usage_type'] = Item::normalizeUsageType($rawUsage, $isProd);
        } elseif ($isCreate) {
            $validated['usage_type'] = Item::USAGE_PRODUCTION;
        }
        unset($validated['is_production'], $validated['item_category']);

        return $validated;
    }
}
