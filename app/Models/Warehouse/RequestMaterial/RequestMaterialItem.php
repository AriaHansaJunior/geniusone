<?php

namespace App\Models\Warehouse\RequestMaterial;

use App\Models\Concerns\HasCompositePrimaryKey;
use App\Models\Master\Material\Item;
use App\Models\Warehouse\Facility\Warehouse;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class RequestMaterialItem extends Model
{
    use HasCompositePrimaryKey, HasFactory, SoftDeletes;

    protected $table = 'request_material_item';

    public $incrementing = false;

    protected $primaryKey = ['items_id', 'request_material_id'];

    protected $fillable = [
        'items_id',
        'request_material_id',
        'origin_warehouses_id',
        'request',
        'remark',
    ];

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class, 'items_id');
    }

    public function originWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'origin_warehouses_id');
    }

    public function requestMaterial(): BelongsTo
    {
        return $this->belongsTo(RequestMaterial::class, 'request_material_id');
    }
}
