<?php

namespace App\Models\Master\Material;

use App\Models\Master\Customs\CustomsReport;
use App\Models\Master\Customs\Facility;
use App\Models\Master\Customs\HsCode;
use App\Models\Master\Organization\JobNumber;
use App\Models\Master\Partner\Origin;
use App\Models\System\Auth\User;
use App\Models\Warehouse\Facility\Warehouse;
use App\Models\Warehouse\Inventory\WarehouseStock;
use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Item extends Model
{
    use HasFactory, LogsActivity, SoftDeletes;

    public const USAGE_PRODUCTION = 'PRODUCTION';

    public const USAGE_NON_PRODUCTION = 'NON_PRODUCTION';

    protected $table = 'items';

    protected $fillable = [
        'categories_id',
        'classifications_id',
        'status',
        'code',
        'external_code',
        'name',
        'trace_by_lot',
        'facilities_id',
        'warehouses_id',
        'origins_id',
        'item_types_id',
        'usage_type',
        'units_of_measurements_id',
        'unit_conversion',
        'netto',
        'colours_id',
        'brands_id',
        'size',
        'dimension_p',
        'dimension_l',
        'dimension_t',
        'styles_id',
        'customs_reports_id',
        'group_scrap_items_id',
        'specifications_id',
        'hs_code_id',
        'stock',
        'updated_by',
        'created_by',
        'smallest_unit_id',
        'greatest_unit_id',
        'job_number_id',
    ];

    protected $appends = [
        'item_category',
        'warehouse_name',
        'is_production',
    ];

    public function classification(): BelongsTo
    {
        return $this->belongsTo(Classification::class, 'classifications_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'categories_id');
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class, 'facilities_id');
    }

    public function defaultWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouses_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouses_id');
    }

    public static function normalizeUsageType(mixed $value, ?bool $isProduction = null): string
    {
        if ($isProduction !== null) {
            return $isProduction ? self::USAGE_PRODUCTION : self::USAGE_NON_PRODUCTION;
        }

        $norm = strtoupper(str_replace(['-', ' '], '_', trim((string) $value)));
        if (in_array($norm, ['NON_PRODUCTION', 'NON_PRODUKSI', 'NONPRODUKSI', 'INTERNAL', 'NONPROD'], true)) {
            return self::USAGE_NON_PRODUCTION;
        }

        return self::USAGE_PRODUCTION;
    }

    public function resolvedUsageType(): string
    {
        return strtoupper((string) ($this->usage_type ?: self::USAGE_PRODUCTION)) === self::USAGE_NON_PRODUCTION
            ? self::USAGE_NON_PRODUCTION
            : self::USAGE_PRODUCTION;
    }

    public function isProductionItem(): bool
    {
        return $this->resolvedUsageType() === self::USAGE_PRODUCTION;
    }

    public function isNonProductionItem(): bool
    {
        return $this->resolvedUsageType() === self::USAGE_NON_PRODUCTION;
    }

    public function getItemCategoryAttribute(): string
    {
        return $this->isNonProductionItem() ? 'Non-Produksi' : 'Produksi';
    }

    public function getIsProductionAttribute(): bool
    {
        return $this->isProductionItem();
    }

    public function getWarehouseNameAttribute(): ?string
    {
        if ($this->relationLoaded('warehouse')) {
            return $this->getRelation('warehouse')?->name;
        }
        if ($this->relationLoaded('defaultWarehouse')) {
            return $this->getRelation('defaultWarehouse')?->name;
        }

        return null;
    }

    public function unitOfMeasurement(): BelongsTo
    {
        return $this->belongsTo(UnitOfMeasurement::class, 'units_of_measurements_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(UnitOfMeasurement::class, 'units_of_measurements_id');
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class, 'brands_id');
    }

    public function smallestUnit(): BelongsTo
    {
        return $this->belongsTo(UnitOfMeasurement::class, 'smallest_unit_id');
    }

    public function greatestUnit(): BelongsTo
    {
        return $this->belongsTo(UnitOfMeasurement::class, 'greatest_unit_id');
    }

    public function createdByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function jobNumber(): BelongsTo
    {
        return $this->belongsTo(JobNumber::class, 'job_number_id');
    }

    public function origin(): BelongsTo
    {
        return $this->belongsTo(Origin::class, 'origins_id');
    }

    public function itemType(): BelongsTo
    {
        return $this->belongsTo(ItemType::class, 'item_types_id');
    }

    public function colour(): BelongsTo
    {
        return $this->belongsTo(Colour::class, 'colours_id');
    }

    public function style(): BelongsTo
    {
        return $this->belongsTo(Style::class, 'styles_id');
    }

    public function customsReport(): BelongsTo
    {
        return $this->belongsTo(CustomsReport::class, 'customs_reports_id');
    }

    public function groupScrapItem(): BelongsTo
    {
        return $this->belongsTo(GroupScrapItem::class, 'group_scrap_items_id');
    }

    public function specification(): BelongsTo
    {
        return $this->belongsTo(Specification::class, 'specifications_id');
    }

    public function hsCode(): BelongsTo
    {
        return $this->belongsTo(HsCode::class, 'hs_code_id');
    }

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function warehouseStocks(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(WarehouseStock::class, 'items_id');
    }

    public function warehouses(): BelongsToMany
    {
        return $this->belongsToMany(
            \App\Models\Warehouse\Facility\Warehouse::class,
            'item_warehouse',
            'items_id',
            'warehouses_id'
        )->withPivot('quantity')->withTimestamps();
    }
}
