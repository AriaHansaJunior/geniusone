<?php

namespace App\Models\Procurement\PurchaseRequest;

use App\Models\Master\Organization\Department;
use App\Models\Master\Organization\Section;
use App\Models\System\Auth\User;
use App\Traits\LogsActivity;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class PurchaseRequisition extends Model
{
    use HasFactory, LogsActivity, SoftDeletes;

    public const CATEGORY_STANDARD = 'STANDARD';

    public const CATEGORY_INTERNAL = 'INTERNAL';

    protected $table = 'purchase_requisitions';

    protected $fillable = [
        'pr_number',
        'pr_category',
        'is_internal',
        'purpose_label',
        'departments_id',
        'creator',
        'date',
        'due_date',
        'sections_id',
        'attachment_file',
        'status',
        'updated_by',
        'revision',
        'rejection_note',
    ];

    protected $casts = [
        'is_internal' => 'boolean',
    ];

    public static function isInternalCategoryValue(?string $category, ?string $type = null): bool
    {
        $cat = strtoupper(str_replace(['-', ' '], '_', trim((string) $category)));
        if (in_array($cat, [self::CATEGORY_INTERNAL, 'NON_PRODUCTION', 'NON_PRODUKSI', 'NONPRODUKSI'], true)) {
            return true;
        }

        $normType = strtolower(trim((string) $type));

        return $normType !== '' && (
            str_contains($normType, 'internal')
            || str_contains($normType, 'non-prod')
            || str_contains($normType, 'non prod')
            || str_contains($normType, 'non_prod')
        );
    }

    public function isInternalPr(): bool
    {
        return (bool) $this->is_internal
            || strtoupper((string) ($this->pr_category ?? '')) === self::CATEGORY_INTERNAL;
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'departments_id');
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class, 'sections_id');
    }

    public function creatorUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creator');
    }

    public function updatedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseRequisitionItem::class, 'purchase_requisitions_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(ApprovalPr::class, 'purchase_requisitions_id');
    }

    public function isFullyApproved(): bool
    {
        $rawAttr = $this->attributes['status'] ?? '';

        if ($rawAttr === 'Rejected') {
            return false;
        }

        $appr2 = $this->relationLoaded('approvals')
            ? $this->approvals->where('approval_ke', '2')->first()
            : $this->approvals()->where('approval_ke', '2')->first();

        if ($appr2 && (int) $appr2->status === 2) {
            return false;
        }

        $appr1 = $this->relationLoaded('approvals')
            ? $this->approvals->where('approval_ke', '1')->first()
            : $this->approvals()->where('approval_ke', '1')->first();

        if ($appr1 && (int) $appr1->status === 2) {
            return false;
        }

        if ($appr2 && (int) $appr2->status === 1) {
            return true;
        }

        return in_array($rawAttr, ['Approved', 'Approved 2', 'Ordered', 'Outstanding', 'Partial Closing'], true)
            || in_array($this->status, ['Approved', 'Approved 2', 'Ordered', 'Outstanding', 'Partial Closing'], true);
    }

    public function getStatusAttribute(): string
    {
        $rawAttr = $this->attributes['status'] ?? '';

        if ($rawAttr === 'Rejected') {
            return 'Rejected';
        }

        $appr2 = $this->approvals->where('approval_ke', '2')->first();
        if ($appr2 && (int) $appr2->status === 2) {
            return 'Rejected';
        }

        $appr1 = $this->approvals->where('approval_ke', '1')->first();
        if ($appr1 && (int) $appr1->status === 2) {
            return 'Rejected';
        }

        $isApproved2 = in_array($rawAttr, ['Approved', 'Approved 2', 'Ordered', 'Outstanding'], true)
            || ($appr2 && (int) $appr2->status === 1);

        if ($isApproved2) {
            $items = $this->relationLoaded('items') ? $this->items : $this->items()->with('orderItems')->get();
            if ($items->isNotEmpty()) {
                $allClosed = $items->every(fn ($it) => (bool) $it->is_closed);
                if ($allClosed) {
                    return 'Closing';
                }

                $unclosedItems = $items->filter(fn ($it) => ! (bool) $it->is_closed);
                if ($unclosedItems->isNotEmpty()) {
                    $itemsFullyOrdered = $unclosedItems->filter(function ($it) {
                        if (! $it->orderItems || $it->orderItems->isEmpty()) {
                            return false;
                        }
                        return (float) $it->orderItems->sum('order') >= (float) $it->quantity;
                    });

                    if ($itemsFullyOrdered->count() >= $unclosedItems->count()) {
                        return 'Ordered';
                    }
                }
            }
            return 'Outstanding';
        }

        if (in_array($rawAttr, ['Waiting for Approve 2', 'Approved 1'], true)) {
            return 'Waiting for Approve 2';
        }

        if ($appr1 && (int) $appr1->status === 1) {
            return 'Waiting for Approve 2';
        }

        if (! empty($rawAttr)) {
            return $rawAttr;
        }

        return 'Waiting for Approve 1';
    }
}
