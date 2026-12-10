<?php

namespace App\Services\Procurement;

use App\Models\Procurement\PurchaseRequest\PurchaseRequisition;
use App\Models\Procurement\PurchaseRequest\PurchaseRequisitionItem;
use App\Models\Master\Organization\Section;
use App\Services\DocumentNumber\DocumentNumberGenerator;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class PurchaseRequisitionService
{
    public function createPr(array $headerData, array $itemsData, int $userId): PurchaseRequisition
    {
        return $this->createRequisition($headerData, $itemsData, $userId);
    }

    /**
     * Create a new Purchase Requisition with its line items.
     */
    public function createRequisition(array $headerData, array $items, int $userId): PurchaseRequisition
    {
        if (empty($items)) {
            throw new InvalidArgumentException('A Purchase Requisition must contain at least one item.');
        }

        return DB::transaction(function () use ($headerData, $items, $userId) {
            $isInternal = (bool) ($headerData['is_internal'] ?? false)
                || PurchaseRequisition::isInternalCategoryValue(
                    $headerData['pr_category'] ?? null,
                    $headerData['pr_type'] ?? ($headerData['requisition_type'] ?? null)
                );
            $prCategory = $isInternal ? PurchaseRequisition::CATEGORY_INTERNAL : PurchaseRequisition::CATEGORY_STANDARD;

            // Generate official document number if not manually provided
            $prNumber = $headerData['pr_number']
                ?? ($isInternal
                    ? DocumentNumberGenerator::generateInternalPrNumber()
                    : DocumentNumberGenerator::generatePrNumber());

            $deptId = $headerData['departments_id'] ?? $headerData['department_id'] ?? null;
            if (! $deptId) {
                throw new InvalidArgumentException('Department is required to create a Purchase Requisition.');
            }
            $secId = $headerData['sections_id'] ?? $headerData['section_id'] ?? null;
            if (! $secId) {
                $firstSec = Section::first();
                if (! $firstSec) {
                    throw new InvalidArgumentException('Section master data is missing. Cannot create Purchase Requisition.');
                }
                $secId = $firstSec->id;
            }
            $dueDate = $headerData['due_date'] ?? now()->addDays(7)->format('Y-m-d');
            $date = $headerData['date'] ?? $headerData['date_pr'] ?? now()->format('d-M-Y');

            $requisition = PurchaseRequisition::create([
                'pr_number' => $prNumber,
                'pr_category' => $prCategory,
                'is_internal' => $isInternal,
                'purpose_label' => $headerData['purpose_label'] ?? null,
                'departments_id' => $deptId,
                'creator' => $userId,
                'date' => $date,
                'due_date' => $dueDate,
                'sections_id' => $secId,
                'attachment_file' => $headerData['attachment_file'] ?? null,
                'status' => $headerData['status'] ?? 'Waiting for Approve 1',
                'revision' => $headerData['revision'] ?? 0,
            ]);

            foreach ($items as $item) {
                $usageType = $item['usage_type'] ?? ($isInternal ? 'NON_PRODUCTION' : 'PRODUCTION');
                $isProduction = array_key_exists('is_production', $item)
                    ? (bool) $item['is_production']
                    : ($usageType === 'PRODUCTION');

                PurchaseRequisitionItem::create([
                    'purchase_requisitions_id' => $requisition->id,
                    'items_id' => $item['items_id'],
                    'usage_type' => $usageType,
                    'is_production' => $isProduction,
                    'job_number_id' => $item['job_number_id'] ?? $headerData['job_number_id'] ?? null,
                    'job_number' => $item['job_number'] ?? $headerData['job_number'] ?? null,
                    'quantity' => (string) ($item['quantity'] ?? '1'),
                    'remark' => $item['remark'] ?? null,
                    'due_date' => $item['due_date'] ?? $requisition->due_date,
                    'note' => $item['note'] ?? $item['notes'] ?? null,
                ]);
            }

            return $requisition->load(['department', 'section', 'creatorUser', 'items.item.defaultWarehouse', 'items.jobNumberModel']);
        });
    }

    /**
     * Find PR by document code or slug format (e.g. 0026/PR-IMLI/X/2026 or 0026-PR-IMLI-X-2026).
     */
    public function findByCode(string $code): ?PurchaseRequisition
    {
        // Normalize slash or hyphen formats
        $normalizedSlash = str_replace('-', '/', $code);
        $normalizedHyphen = str_replace('/', '-', $code);
        $cleanCode = preg_replace('/[^A-Za-z0-9]/', '', $code);

        return PurchaseRequisition::with([
            'department',
            'section',
            'creatorUser',
            'updatedByUser',
            'items.item.unitOfMeasurement',
            'items.jobNumberModel',
            'approvals.user',
        ])
            ->where('pr_number', $code)
            ->orWhere('pr_number', $normalizedSlash)
            ->orWhere('pr_number', $normalizedHyphen)
            ->orWhere('id', is_numeric($code) ? $code : null)
            ->orWhereRaw("REPLACE(REPLACE(pr_number, '/', ''), '-', '') = ?", [$cleanCode])
            ->first();
    }

    /**
     * Update an existing Purchase Requisition.
     */
    public function updateRequisition(int $id, array $headerData, ?array $items = null, ?int $userId = null): PurchaseRequisition
    {
        return DB::transaction(function () use ($id, $headerData, $items, $userId) {
            $requisition = PurchaseRequisition::findOrFail($id);

            // Cannot update if already fully approved or complete without revision
            if (in_array($requisition->status, ['Approved', 'Approved 2', 'Ordered', 'Closing', 'Complete'], true) && ! isset($headerData['revision'])) {
                throw new InvalidArgumentException('Cannot modify approved/ordered/completed PR without revision.');
            }

            if ($userId) {
                $headerData['updated_by'] = $userId;
            }

            $requisition->update($headerData);

            if ($items !== null) {
                // Delete previous items and reinsert
                PurchaseRequisitionItem::where('purchase_requisitions_id', $requisition->id)->delete();

                foreach ($items as $item) {
                    $usageType = $item['usage_type'] ?? ($requisition->isInternalPr() ? 'NON_PRODUCTION' : 'PRODUCTION');
                    $isProduction = array_key_exists('is_production', $item)
                        ? (bool) $item['is_production']
                        : ($usageType === 'PRODUCTION');

                    PurchaseRequisitionItem::create([
                        'purchase_requisitions_id' => $requisition->id,
                        'items_id' => $item['items_id'],
                        'usage_type' => $usageType,
                        'is_production' => $isProduction,
                        'job_number_id' => $item['job_number_id'] ?? $headerData['job_number_id'] ?? null,
                        'job_number' => $item['job_number'] ?? $headerData['job_number'] ?? null,
                        'quantity' => (string) ($item['quantity'] ?? '1'),
                        'remark' => $item['remark'] ?? null,
                        'due_date' => $item['due_date'] ?? $requisition->due_date,
                        'note' => $item['note'] ?? $item['notes'] ?? null,
                    ]);
                }
            }

            return $requisition->fresh(['department', 'section', 'creatorUser', 'items.item']);
        });
    }

    /**
     * List PRs with filtering, search, sorting, and pagination.
     */
    public function listRequisitions(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = PurchaseRequisition::with([
            'department',
            'section',
            'creatorUser',
            'items.item',
            'items.jobNumberModel',
        ]);

        // Search by PR number or remark
        if (! empty($filters['search'])) {
            $s = $filters['search'];
            $query->where(function ($q) use ($s) {
                $q->where('pr_number', 'like', "%{$s}%")
                    ->orWhereHas('items', function ($iq) use ($s) {
                        $iq->where('remark', 'like', "%{$s}%")
                            ->orWhereHas('item', function ($mq) use ($s) {
                                $mq->where('name', 'like', "%{$s}%")
                                    ->orWhere('code', 'like', "%{$s}%");
                            });
                    });
            });
        }

        // Filter by Department
        if (! empty($filters['department_id'])) {
            $query->where('departments_id', $filters['department_id']);
        }

        // Filter by Section
        if (! empty($filters['section_id'])) {
            $query->where('sections_id', $filters['section_id']);
        }

        // Filter by Status
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['pr_category'])) {
            $query->where('pr_category', strtoupper((string) $filters['pr_category']));
        }

        if (isset($filters['is_internal']) && $filters['is_internal'] !== '') {
            $query->where('is_internal', filter_var($filters['is_internal'], FILTER_VALIDATE_BOOLEAN));
        }

        // Sorting (allowlisted column & direction)
        $allowedSorts = ['id', 'pr_number', 'date', 'due_date', 'status', 'created_at', 'updated_at'];
        $sortField = in_array($filters['sort_by'] ?? '', $allowedSorts, true) ? $filters['sort_by'] : 'created_at';
        $sortOrder = strtolower((string) ($filters['sort_order'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';
        $query->orderBy($sortField, $sortOrder);

        return $query->paginate($perPage);
    }

    /**
     * Soft delete a Purchase Requisition.
     */
    public function deleteRequisition(int $id, ?int $userId = null): bool
    {
        return DB::transaction(function () use ($id, $userId) {
            $requisition = PurchaseRequisition::findOrFail($id);

            // BE-05: Locking check
            $this->assertNotLocked($requisition);

            if ($userId) {
                $requisition->update(['updated_by' => $userId]);
            }

            PurchaseRequisitionItem::where('purchase_requisitions_id', $requisition->id)->delete();

            return (bool) $requisition->delete();
        });
    }

    /**
     * BE-05: Assert that PR is not immutable/locked.
     */
    public function assertNotLocked(PurchaseRequisition $pr): void
    {
        if (in_array($pr->status, ['Approved', 'Approved 2', 'Ordered', 'Closing', 'Complete'], true)) {
            throw new InvalidArgumentException("Purchase Requisition '{$pr->pr_number}' is approved/ordered/completed and locked from modifications.");
        }
    }

    /**
     * Summarize all unclosed Non-Production items unlocked by 2x-approved PR Internal documents.
     */
    public function approvedInternalItemSummaries(?int $onlyItemId = null): array
    {
        $query = PurchaseRequisition::with([
            'department',
            'items.item',
            'items.orderItems',
            'approvals',
        ])->where(function ($q) {
            $q->where('is_internal', true)
                ->orWhere('pr_category', PurchaseRequisition::CATEGORY_INTERNAL);
        });

        if ($onlyItemId !== null) {
            $query->whereHas('items', fn ($iq) => $iq->where('items_id', $onlyItemId));
        }

        $grouped = [];
        foreach ($query->get() as $pr) {
            if (! $pr->isFullyApproved()) {
                continue;
            }

            foreach ($pr->items as $line) {
                if ((bool) $line->is_closed || ! $line->items_id) {
                    continue;
                }
                $itemId = (int) $line->items_id;
                if ($onlyItemId !== null && $itemId !== $onlyItemId) {
                    continue;
                }

                if (! isset($grouped[$itemId])) {
                    $grouped[$itemId] = [
                        'items_id' => $itemId,
                        'item_code' => $line->item?->code ?? '',
                        'item_name' => $line->item?->name ?? '',
                        'pr_numbers' => [],
                        'total_approved_qty' => 0.0,
                        'latest_due_date' => null,
                        'departments' => [],
                        'remarks' => [],
                    ];
                }

                if ($pr->pr_number && ! in_array($pr->pr_number, $grouped[$itemId]['pr_numbers'], true)) {
                    $grouped[$itemId]['pr_numbers'][] = $pr->pr_number;
                }

                $grouped[$itemId]['total_approved_qty'] += (float) ($line->quantity ?? 0);

                $lineDue = $line->due_date ?: $pr->due_date;
                if ($lineDue && ($grouped[$itemId]['latest_due_date'] === null || $lineDue > $grouped[$itemId]['latest_due_date'])) {
                    $grouped[$itemId]['latest_due_date'] = $lineDue;
                }

                $deptName = $pr->department?->name;
                if ($deptName && ! in_array($deptName, $grouped[$itemId]['departments'], true)) {
                    $grouped[$itemId]['departments'][] = $deptName;
                }

                $rem = trim((string) ($line->remark ?? ''));
                if ($rem !== '' && ! in_array($rem, $grouped[$itemId]['remarks'], true)) {
                    $grouped[$itemId]['remarks'][] = $rem;
                }
            }
        }

        return array_values($grouped);
    }

    public function hasApprovedInternalRequisitionForItem(int $itemId): bool
    {
        return count($this->approvedInternalItemSummaries($itemId)) > 0;
    }
}
