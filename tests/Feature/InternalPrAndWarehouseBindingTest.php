<?php

namespace Tests\Feature;

use App\Models\Master\Customs\Facility;
use App\Models\Master\Finance\Account;
use App\Models\Master\Finance\Currency;
use App\Models\Master\Finance\DeliveryTerm;
use App\Models\Master\Finance\PaymentMethod;
use App\Models\Master\Finance\PaymentTerm;
use App\Models\Master\Finance\RafaksiType;
use App\Models\Master\Finance\Valuta;
use App\Models\Master\Material\Classification;
use App\Models\Master\Material\Item;
use App\Models\Master\Material\ItemType;
use App\Models\Master\Material\UnitOfMeasurement;
use App\Models\Master\Organization\Department;
use App\Models\Master\Organization\JobNumber;
use App\Models\Master\Organization\ReportingType;
use App\Models\Master\Organization\Section;
use App\Models\Master\Partner\Country;
use App\Models\Master\Partner\Port;
use App\Models\Master\Partner\Supplier;
use App\Models\Procurement\PurchaseOrder\PoType;
use App\Models\Procurement\PurchaseOrder\PurchaseOrder;
use App\Models\Procurement\PurchaseRequest\PurchaseRequisition;
use App\Models\Procurement\PurchaseRequest\PurchaseRequisitionItem;
use App\Models\System\Auth\User;
use App\Models\Warehouse\Facility\Warehouse;
use App\Models\Warehouse\Facility\WarehouseCoordinate;
use App\Models\Warehouse\Facility\WarehouseType;
use App\Models\Warehouse\InboundStorage\BpbReceiveMaterial;
use App\Models\Warehouse\RequestMaterial\RequestMaterial;
use App\Models\Warehouse\RequestMaterial\TypeOfRequest;
use App\Services\Inventory\InventoryService;
use Database\Seeders\GovernanceAndRbacSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class InternalPrAndWarehouseBindingTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $requester;

    protected User $procurement;

    protected User $ppic;

    protected User $warehouseUser;

    protected User $approver1;

    protected User $approver2;

    protected Department $deptProduction;

    protected Department $deptOffice;

    protected Section $sectionDefault;

    protected Warehouse $whProduction;

    protected Warehouse $whAtk;

    protected Classification $classification;

    protected Facility $facilityNonKb;

    protected UnitOfMeasurement $uom;

    protected ItemType $itemType;

    protected JobNumber $jobNumber;

    protected Supplier $supplier;

    protected PoType $poTypeStd;

    protected Valuta $idr;

    protected DeliveryTerm $delivTerm;

    protected PaymentTerm $payTerm;

    protected PaymentMethod $payMethod;

    protected TypeOfRequest $requestType;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(GovernanceAndRbacSeeder::class);

        $whType = WarehouseType::create(['name' => 'General Storage', 'status' => 1]);
        $this->whProduction = Warehouse::create([
            'code' => 'WH-PROD',
            'name' => 'Gudang Produksi Utama',
            'warehouse_types_id' => $whType->id,
            'status' => 1,
        ]);
        $this->whAtk = Warehouse::create([
            'code' => 'WH-ATK',
            'name' => 'Gudang ATK Internal',
            'warehouse_types_id' => $whType->id,
            'status' => 1,
        ]);

        WarehouseCoordinate::create(['warehouses_id' => $this->whProduction->id, 'code' => 'P-01', 'name' => 'P-01', 'status' => 1]);
        WarehouseCoordinate::create(['warehouses_id' => $this->whAtk->id, 'code' => 'A-01', 'name' => 'A-01', 'status' => 1]);

        $this->deptProduction = Department::create([
            'name' => 'Production Floor',
            'warehouses_id' => $this->whProduction->id,
            'status' => 1,
        ]);
        $this->deptOffice = Department::create([
            'name' => 'GA & Office',
            'warehouses_id' => $this->whAtk->id,
            'status' => 1,
        ]);
        $this->sectionDefault = Section::create([
            'name' => 'General Section',
            'departments_id' => $this->deptProduction->id,
            'status' => 1,
        ]);

        $this->admin = User::create([
            'username' => 'int-admin',
            'name' => 'Admin Int',
            'email' => 'int-admin@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_SUPERADMIN,
            'departments_id' => $this->deptOffice->id,
            'status' => 1,
        ]);
        $this->requester = User::create([
            'username' => 'int-requester',
            'name' => 'Office Requester',
            'email' => 'int-requester@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_REQUESTER,
            'departments_id' => $this->deptOffice->id,
            'status' => 1,
        ]);
        $this->procurement = User::create([
            'username' => 'int-procurement',
            'name' => 'Procurement Officer',
            'email' => 'int-procurement@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_PROCUREMENT,
            'departments_id' => $this->deptProduction->id,
            'status' => 1,
        ]);
        $this->ppic = User::create([
            'username' => 'int-ppic',
            'name' => 'PPIC Officer',
            'email' => 'int-ppic@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_PPIC,
            'departments_id' => $this->deptOffice->id,
            'status' => 1,
        ]);
        $this->warehouseUser = User::create([
            'username' => 'int-warehouse',
            'name' => 'Warehouse User',
            'email' => 'int-warehouse@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_WAREHOUSE,
            'departments_id' => $this->deptProduction->id,
            'status' => 1,
        ]);
        $this->approver1 = User::create([
            'username' => 'int-appr1',
            'name' => 'Approver 1',
            'email' => 'int-appr1@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_APPROVER_TIER1,
            'status' => 1,
        ]);
        $this->approver2 = User::create([
            'username' => 'int-appr2',
            'name' => 'Approver 2',
            'email' => 'int-appr2@geniusone.test',
            'password' => 'secret123',
            'role' => User::ROLE_APPROVER_TIER2,
            'status' => 1,
        ]);

        $acc = Account::create([
            'code' => '115.88',
            'name' => 'Test Inventory Account',
            'category' => 'Inventory',
            'status' => 'active',
        ]);
        $rep = ReportingType::create(['name' => 'Reportable', 'status' => 1]);
        $this->classification = Classification::create([
            'code' => 'CLS-1',
            'name' => 'Raw Material',
            'reporting_types_id' => $rep->id,
            'accounts_id' => $acc->id,
            'status' => 1,
        ]);
        $this->facilityNonKb = Facility::create(['name' => 'NON FASILITAS', 'status' => 1]);
        $this->uom = UnitOfMeasurement::create(['code' => 'PCS', 'name' => 'Pieces', 'status' => 1]);
        $this->itemType = ItemType::create(['name' => 'Physical Goods', 'status' => 1]);
        $this->jobNumber = JobNumber::create(['code' => 'JOB-2026-INT', 'name' => 'JOB-2026-INT', 'status' => 1]);

        $currency = Currency::create(['name' => 'IDR', 'status' => 1]);
        $country = Country::create(['code' => 'ID', 'name' => 'Indonesia', 'status' => 1]);
        $port = Port::create(['name' => 'Surabaya', 'status' => 1]);
        $raf = RafaksiType::create(['code' => 'RAF-0', 'name' => 'No Rafaksi', 'status' => 1]);
        $this->poTypeStd = PoType::create(['code' => 'STD', 'name' => 'PO Standard', 'status' => 1]);
        $this->idr = Valuta::create(['code' => 'IDR', 'name' => 'IDR', 'status' => 1]);
        $this->delivTerm = DeliveryTerm::create(['name' => 'Loco', 'status' => 1]);
        $this->payTerm = PaymentTerm::create(['name' => 'Net 30', 'status' => 1]);
        $this->payMethod = PaymentMethod::create(['name' => 'Bank Transfer', 'status' => 1]);
        $this->supplier = Supplier::create([
            'code' => 'SUP-INT-01',
            'name' => 'PT Supplier Nusantara',
            'address' => 'Kawasan Industri Surabaya',
            'countries_id' => $country->id,
            'payment_terms_id' => $this->payTerm->id,
            'payment_methods_id' => $this->payMethod->id,
            'ports_id' => $port->id,
            'currencies_id' => $currency->id,
            'rafaksi_types_id' => $raf->id,
            'status' => 1,
        ]);

        $this->requestType = TypeOfRequest::create([
            'name' => 'Office Supply Issue',
            'departments_id' => $this->deptOffice->id,
            'requires_job_number' => false,
            'status' => 1,
        ]);
    }

    public function test_master_item_records_warehouse_and_production_classification_and_filters(): void
    {
        $prodRes = $this->actingAs($this->procurement, 'web')
            ->postJson('/api/exim/master/items', [
                'name' => 'Copper Rod Production',
                'classifications_id' => $this->classification->id,
                'facilities_id' => $this->facilityNonKb->id,
                'units_of_measurements_id' => $this->uom->id,
                'warehouses_id' => $this->whProduction->id,
                'usage_type' => 'PRODUCTION',
            ]);
        $prodRes->assertStatus(201)
            ->assertJsonPath('data.warehouses_id', $this->whProduction->id)
            ->assertJsonPath('data.usage_type', 'PRODUCTION');

        $nonProdRes = $this->actingAs($this->procurement, 'web')
            ->postJson('/api/exim/master/items', [
                'name' => 'A4 Paper Stationery',
                'classifications_id' => $this->classification->id,
                'facilities_id' => $this->facilityNonKb->id,
                'units_of_measurements_id' => $this->uom->id,
                'default_warehouse_id' => $this->whAtk->id,
                'is_production' => false,
            ]);
        $nonProdRes->assertStatus(201)
            ->assertJsonPath('data.warehouses_id', $this->whAtk->id)
            ->assertJsonPath('data.usage_type', 'NON_PRODUCTION')
            ->assertJsonPath('data.default_warehouse.id', $this->whAtk->id);

        $this->actingAs($this->procurement, 'web')
            ->getJson('/api/exim/master/items?usage_type=NON_PRODUCTION')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'A4 Paper Stationery');

        $this->actingAs($this->procurement, 'web')
            ->getJson("/api/exim/master/items?warehouses_id={$this->whProduction->id}")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Copper Rod Production');
    }

    public function test_internal_pr_separation_and_production_vs_non_production_enforcement(): void
    {
        $prodItem = Item::create([
            'code' => 'ITM-PROD-01',
            'name' => 'Production Raw Steel',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whProduction->id,
            'usage_type' => Item::USAGE_PRODUCTION,
            'status' => 1,
        ]);

        $nonProdItem = Item::create([
            'code' => 'ITM-NONPROD-01',
            'name' => 'Printer Ink Cartridge',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whAtk->id,
            'usage_type' => Item::USAGE_NON_PRODUCTION,
            'status' => 1,
        ]);

        // 1. Standard PR rejects Non-Production item -> 422 (tested as PPIC); non-PPIC roles get 403
        $this->actingAs($this->ppic, 'web')
            ->postJson('/api/procurement/pr', [
                'departments_id' => $this->deptOffice->id,
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 5]],
            ])
            ->assertStatus(422);

        foreach ([$this->requester, $this->procurement, $this->warehouseUser] as $nonPpicUser) {
            $this->actingAs($nonPpicUser, 'web')
                ->postJson('/api/procurement/pr', [
                    'departments_id' => $this->deptProduction->id,
                    'items' => [['items_id' => $prodItem->id, 'quantity' => 5]],
                ])
                ->assertStatus(403);
        }

        // 2. Internal PR rejects Production item -> 422
        $this->actingAs($this->requester, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'departments_id' => $this->deptOffice->id,
                'purpose_label' => 'Keperluan Kantor GA',
                'items' => [['items_id' => $prodItem->id, 'quantity' => 5]],
            ])
            ->assertStatus(422);

        // 3. Rejects mismatched usage_type / is_production override against Master Item -> 422
        $this->actingAs($this->requester, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'departments_id' => $this->deptOffice->id,
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 5, 'is_production' => true]],
            ])
            ->assertStatus(422);

        // 4. Valid PR Internal succeeds for ALL roles (requester, procurement, warehouse, ppic)
        $internalRes = $this->actingAs($this->requester, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'departments_id' => $this->deptOffice->id,
                'purpose_label' => 'Pengadaan ATK & IT Non-Produksi',
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 10]],
            ]);
        $internalRes->assertStatus(201)
            ->assertJsonPath('data.pr_category', 'INTERNAL')
            ->assertJsonPath('data.is_internal', true)
            ->assertJsonPath('data.purpose_label', 'Pengadaan ATK & IT Non-Produksi')
            ->assertJsonPath('data.items.0.usage_type', 'NON_PRODUCTION')
            ->assertJsonPath('data.items.0.is_production', false);

        $internalPrId = (int) $internalRes->json('data.id');
        $internalPrNumber = (string) $internalRes->json('data.pr_number');
        $this->assertStringContainsString('/PRI-IMLI/', $internalPrNumber);

        // 5. Procurement & Warehouse CAN create PR Internal (201), and only PPIC CAN create Standard PR (201)
        $this->actingAs($this->procurement, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 5]],
            ])
            ->assertStatus(201);

        $this->actingAs($this->warehouseUser, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 3]],
            ])
            ->assertStatus(201);

        $ppicInternalRes = $this->actingAs($this->ppic, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'due_date' => now()->addDays(7)->format('Y-m-d'),
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 2]],
            ]);
        $ppicInternalRes->assertStatus(201)
            ->assertJsonPath('data.pr_category', 'INTERNAL')
            ->assertJsonPath('data.is_internal', true)
            ->assertJsonPath('data.departments_id', $this->deptOffice->id);

        $stdRes = $this->actingAs($this->ppic, 'web')
            ->postJson('/api/procurement/pr', [
                'departments_id' => $this->deptProduction->id,
                'items' => [['items_id' => $prodItem->id, 'quantity' => 20]],
            ]);
        $stdRes->assertStatus(201)
            ->assertJsonPath('data.pr_category', 'STANDARD')
            ->assertJsonPath('data.is_internal', false)
            ->assertJsonPath('data.items.0.usage_type', 'PRODUCTION')
            ->assertJsonPath('data.items.0.is_production', true);

        $stdPrId = (int) $stdRes->json('data.id');

        // Non-PPIC cannot alter Standard PR through /pr-internal/{id} endpoint -> 403
        $this->actingAs($this->procurement, 'web')
            ->putJson("/api/procurement/pr-internal/{$stdPrId}", ['note' => 'Bypass'])
            ->assertStatus(403);

        // 6. Index filtering separates PR Internal & Standard PR cleanly
        $this->actingAs($this->ppic, 'web')
            ->getJson('/api/procurement/pr-internal')
            ->assertOk()
            ->assertJsonCount(4, 'rows');

        $this->actingAs($this->ppic, 'web')
            ->getJson('/api/procurement/pr?pr_category=STANDARD')
            ->assertOk()
            ->assertJsonCount(1, 'rows')
            ->assertJsonPath('rows.0.pr_category', 'STANDARD')
            ->assertJsonPath('rows.0.items.0.usage_label', 'Produksi');

        // 7. After Tier 1 approval only, Non-Production item is still NOT unlocked for Standard PR
        $this->actingAs($this->approver1, 'web')
            ->postJson("/api/procurement/pr-internal/{$internalPrId}/approve", ['tier' => 1])
            ->assertOk();

        $this->actingAs($this->ppic, 'web')
            ->getJson('/api/procurement/pr-internal/approved-items')
            ->assertOk()
            ->assertJsonCount(0, 'item_ids');

        $this->actingAs($this->ppic, 'web')
            ->postJson('/api/procurement/pr', [
                'departments_id' => $this->deptOffice->id,
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 5]],
            ])
            ->assertStatus(422);

        // 8. After Tier 2 approval (2x approved -> Outstanding), Non-Production item unlocks for Standard PR
        $this->actingAs($this->approver2, 'web')
            ->postJson("/api/procurement/pr-internal/{$internalPrId}/approve", ['tier' => 2])
            ->assertOk();

        $approvedPr = PurchaseRequisition::findOrFail($internalPrId);
        $this->assertTrue($approvedPr->isFullyApproved());
        $this->assertContains($approvedPr->status, ['Approved', 'Outstanding']);

        $this->actingAs($this->ppic, 'web')
            ->getJson('/api/procurement/pr-internal/approved-items')
            ->assertOk()
            ->assertJsonPath('item_ids.0', $nonProdItem->id)
            ->assertJsonPath('data.0.pr_numbers.0', $internalPrNumber);

        $unlockedStdPrRes = $this->actingAs($this->ppic, 'web')
            ->postJson('/api/procurement/pr', [
                'departments_id' => $this->deptOffice->id,
                'items' => [['items_id' => $nonProdItem->id, 'quantity' => 10, 'remark' => 'From PR Internal']],
            ]);
        $unlockedStdPrRes->assertStatus(201)
            ->assertJsonPath('data.pr_category', 'STANDARD')
            ->assertJsonPath('data.is_internal', false)
            ->assertJsonPath('data.items.0.items_id', $nonProdItem->id)
            ->assertJsonPath('data.items.0.usage_type', 'NON_PRODUCTION');

        // 9. PO cannot bypass Standard PR by linking directly to PR Internal -> 422
        $internalPrItemId = (int) $approvedPr->items()->firstOrFail()->id;
        $this->actingAs($this->procurement, 'web')
            ->postJson('/api/procurement/po', [
                'po_types_id' => $this->poTypeStd->id,
                'supliers_id' => $this->supplier->id,
                'valutas_id' => $this->idr->id,
                'delivery_terms_id' => $this->delivTerm->id,
                'payment_terms_id' => $this->payTerm->id,
                'payment_methods_id' => $this->payMethod->id,
                'due_date' => now()->addDays(7)->format('Y-m-d'),
                'items' => [
                    [
                        'pr_has_items_id' => $internalPrItemId,
                        'items_id' => $nonProdItem->id,
                        'order' => 5,
                        'price' => 10000,
                    ],
                ],
            ])
            ->assertStatus(422);
    }

    public function test_pr_table_view_returns_only_compact_standard_requisition_rows(): void
    {
        $item = Item::create([
            'code' => 'PR-TABLE-ITEM',
            'name' => 'Compact Table Material',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whProduction->id,
            'usage_type' => Item::USAGE_PRODUCTION,
            'status' => 1,
        ]);
        $pr = PurchaseRequisition::create([
            'pr_number' => 'PR-TABLE-001',
            'pr_category' => PurchaseRequisition::CATEGORY_STANDARD,
            'is_internal' => false,
            'departments_id' => $this->deptProduction->id,
            'creator' => $this->requester->id,
            'date' => '2026-12-01',
            'due_date' => '2026-12-15',
            'sections_id' => $this->sectionDefault->id,
            'status' => 'Draft',
        ]);
        PurchaseRequisitionItem::create([
            'purchase_requisitions_id' => $pr->id,
            'items_id' => $item->id,
            'quantity' => '3.5',
            'remark' => 'Compact row remark',
            'due_date' => '2026-12-15',
            'note' => 'Compact row note',
        ]);
        PurchaseRequisition::create([
            'pr_number' => 'PR-TABLE-INTERNAL',
            'pr_category' => PurchaseRequisition::CATEGORY_INTERNAL,
            'is_internal' => true,
            'departments_id' => $this->deptProduction->id,
            'creator' => $this->requester->id,
            'date' => '2026-12-01',
            'due_date' => '2026-12-15',
            'sections_id' => $this->sectionDefault->id,
            'status' => 'Draft',
        ]);
        PurchaseRequisition::create([
            'pr_number' => 'PR-TABLE-002',
            'pr_category' => PurchaseRequisition::CATEGORY_STANDARD,
            'is_internal' => false,
            'departments_id' => $this->deptProduction->id,
            'creator' => $this->requester->id,
            'date' => '2026-12-02',
            'due_date' => '2026-12-16',
            'sections_id' => $this->sectionDefault->id,
            'status' => 'Draft',
        ]);

        $defaultPageResponse = $this->actingAs($this->requester, 'web')
            ->getJson('/api/pr?view=table');
        $defaultPageResponse->assertOk()
            ->assertJsonCount(2, 'rows')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.total', 2);

        $searchResponse = $this->actingAs($this->requester, 'web')
            ->getJson('/api/pr?view=table&per_page=10&search=Compact%20Table%20Material');
        $searchResponse->assertOk()
            ->assertJsonCount(1, 'rows')
            ->assertJsonPath('rows.0.prNumber', 'PR-TABLE-001')
            ->assertJsonPath('meta.total', 1);

        $response = $this->actingAs($this->requester, 'web')
            ->getJson('/api/pr?view=table&per_page=1&page=2');

        $response->assertOk()
            ->assertJsonCount(1, 'rows')
            ->assertJsonPath('rows.0.prNumber', 'PR-TABLE-001')
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('rows.0.totalItem', 1)
            ->assertJsonPath('rows.0.totalQuantity', '3.5000')
            ->assertJsonPath('rows.0.remark', 'Compact row note')
            ->assertJsonMissingPath('rows.0.items')
            ->assertJsonMissingPath('rows.0.approvals');

        $this->assertStringContainsString('Compact Table Material', $response->json('rows.0._search'));
        $this->assertEqualsCanonicalizing([
            'id', '_rawNumber', '_rawStatus', '_rawDate', '_rawDueDate', '_rawDept',
            '_rawRemark', '_rawCreatedBy', '_rawJob', '_rawPr', 'no', 'prNumber',
            'date', 'dueDate', 'jobNumber', 'deptRequest', 'totalItem', 'totalQuantity',
            'remark', 'status', 'createdBy', '_search', 'is_approved', 'is_approved_1',
            'is_approved_2', 'approval_status',
        ], array_keys($response->json('rows.0')));
    }

    public function test_bpb_auto_routes_and_enforces_master_item_warehouse(): void
    {
        $itemInAtk = Item::create([
            'code' => 'ITM-ATK-WARE',
            'name' => 'Desk Folder Pro',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whAtk->id,
            'usage_type' => Item::USAGE_NON_PRODUCTION,
            'status' => 1,
        ]);

        // Create approved Non-KB Direct PO
        $poRes = $this->actingAs($this->procurement, 'web')
            ->postJson('/api/procurement/po', [
                'po_type_id' => $this->poTypeStd->id,
                'supliers_id' => $this->supplier->id,
                'valutas_id' => $this->idr->id,
                'delivery_terms_id' => $this->delivTerm->id,
                'payment_terms_id' => $this->payTerm->id,
                'payment_methods_id' => $this->payMethod->id,
                'is_kawasan_berikat' => false,
                'items' => [
                    [
                        'items_id' => $itemInAtk->id,
                        'order' => 12,
                        'price' => 5000,
                    ],
                ],
            ]);
        $poRes->assertStatus(201);
        $poId = (int) $poRes->json('data.id');
        $poNumber = (string) $poRes->json('data.po_number');
        $poItemId = (int) $poRes->json('data.items.0.id');

        $this->actingAs($this->approver1, 'web')->postJson("/api/procurement/po/{$poId}/approve", ['tier' => 1])->assertOk();
        $this->actingAs($this->approver2, 'web')->postJson("/api/procurement/po/{$poId}/approve", ['tier' => 2])->assertOk();

        // 1. Conflicting warehouse on BPB line must be rejected (422)
        $this->actingAs($this->warehouseUser, 'web')
            ->postJson('/api/warehouse/bpb', [
                'source_type' => 'PO',
                'po_number' => $poNumber,
                'items' => [
                    [
                        'po_has_items_id' => $poItemId,
                        'poNumber' => $poNumber,
                        'items_id' => $itemInAtk->id,
                        'job_number_id' => $this->jobNumber->id,
                        'receiveQty' => 12,
                        'warehouse_id' => $this->whProduction->id,
                    ],
                ],
            ])
            ->assertStatus(422);

        // 2. Omitting warehouse on BPB auto-routes directly to item's owned warehouse (whAtk)
        $bpbRes = $this->actingAs($this->warehouseUser, 'web')
            ->postJson('/api/warehouse/bpb', [
                'source_type' => 'PO',
                'po_number' => $poNumber,
                'items' => [
                    [
                        'po_has_items_id' => $poItemId,
                        'poNumber' => $poNumber,
                        'items_id' => $itemInAtk->id,
                        'job_number_id' => $this->jobNumber->id,
                        'receiveQty' => 12,
                    ],
                ],
            ]);
        $bpbRes->assertStatus(201)
            ->assertJsonPath('data.items.0.warehouse_id', $this->whAtk->id)
            ->assertJsonPath('data.items.0.warehouse', $this->whAtk->name);

        $bpbId = (int) $bpbRes->json('data.id');
        $this->assertEquals($this->whAtk->id, BpbReceiveMaterial::findOrFail($bpbId)->mappings()->first()->warehouses_id);

        // Approve Tier 1 & Tier 2 -> stock enters whAtk!
        $this->actingAs($this->approver1, 'web')->postJson("/api/approval/bpb/{$bpbId}/approve", ['tier' => 1])->assertOk();
        $this->actingAs($this->approver2, 'web')->postJson("/api/approval/bpb/{$bpbId}/approve", ['tier' => 2])->assertOk();

        $inv = app(InventoryService::class);
        $this->assertEquals(12.0, $inv->getWarehouseStockBalance($itemInAtk->id, $this->whAtk->id));
        $this->assertEquals(0.0, $inv->getWarehouseStockBalance($itemInAtk->id, $this->whProduction->id));
    }

    public function test_department_and_user_warehouse_assignment_and_rm_auto_routing(): void
    {
        // Admin updates Department warehouse + User override warehouse via API
        $this->actingAs($this->admin, 'web')
            ->putJson("/api/exim/master/departments/{$this->deptOffice->id}", [
                'warehouses_id' => $this->whAtk->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.warehouses_id', $this->whAtk->id)
            ->assertJsonPath('data.warehouse.name', $this->whAtk->name);

        $this->actingAs($this->requester, 'web')
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.effective_warehouse_id', $this->whAtk->id)
            ->assertJsonPath('data.effective_warehouse_name', $this->whAtk->name);

        $this->actingAs($this->admin, 'web')
            ->getJson("/api/v1/admin/users/{$this->requester->id}")
            ->assertOk()
            ->assertJsonPath('data.department.warehouse_id', $this->whAtk->id)
            ->assertJsonPath('data.effective_warehouse_id', $this->whAtk->id);

        $itemAtk = Item::create([
            'code' => 'ITM-RM-ATK',
            'name' => 'Ballpoint Black',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whAtk->id,
            'usage_type' => Item::USAGE_NON_PRODUCTION,
            'status' => 1,
        ]);

        // Seed stock in both warehouses so stock check doesn't mask warehouse check
        DB::table('warehouse_stocks')->insert([
            [
                'items_id' => $itemAtk->id,
                'warehouses_id' => $this->whAtk->id,
                'quantity' => 50,
                'available_quantity' => 50,
                'allocated_quantity' => 0,
                'location_type' => 'Warehouse',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'items_id' => $itemAtk->id,
                'warehouses_id' => $this->whProduction->id,
                'quantity' => 50,
                'available_quantity' => 50,
                'allocated_quantity' => 0,
                'location_type' => 'Warehouse',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
        DB::table('item_warehouse')->insert([
            ['items_id' => $itemAtk->id, 'warehouses_id' => $this->whAtk->id, 'quantity' => 50, 'created_at' => now(), 'updated_at' => now()],
            ['items_id' => $itemAtk->id, 'warehouses_id' => $this->whProduction->id, 'quantity' => 50, 'created_at' => now(), 'updated_at' => now()],
        ]);

        // 1. Attempting RM with a different warehouse than user's department warehouse -> 422
        $this->actingAs($this->requester, 'web')
            ->postJson('/api/warehouse/request-materials', [
                'type_of_request_id' => $this->requestType->id,
                'warehouses_id' => $this->whProduction->id,
                'items' => [['items_id' => $itemAtk->id, 'quantity' => 5]],
            ])
            ->assertStatus(422);

        // 2. RM without specifying warehouses_id auto-routes directly to department's warehouse (whAtk)
        $rmRes = $this->actingAs($this->requester, 'web')
            ->postJson('/api/warehouse/request-materials', [
                'type_of_request_id' => $this->requestType->id,
                'items' => [['items_id' => $itemAtk->id, 'quantity' => 5]],
            ]);
        $rmRes->assertStatus(201)
            ->assertJsonPath('data.warehouseId', $this->whAtk->id)
            ->assertJsonPath('data.departmentWarehouseId', $this->whAtk->id);

        $rmId = (int) $rmRes->json('data.rawId');
        $this->assertEquals($this->whAtk->id, RequestMaterial::findOrFail($rmId)->warehouses_id);
    }

    public function test_frontend_payload_aliases_for_item_category_and_internal_pr_work_seamlessly(): void
    {
        $itemRes = $this->actingAs($this->procurement, 'web')
            ->postJson('/api/exim/master/items', [
                'name' => 'Printer Ink Toner',
                'classifications_id' => $this->classification->id,
                'facilities_id' => $this->facilityNonKb->id,
                'units_of_measurements_id' => $this->uom->id,
                'warehouses_id' => $this->whAtk->id,
                'item_category' => 'Non-Produksi',
            ]);
        $itemRes->assertStatus(201)
            ->assertJsonPath('data.usage_type', Item::USAGE_NON_PRODUCTION)
            ->assertJsonPath('data.item_category', 'Non-Produksi')
            ->assertJsonPath('data.warehouse.name', $this->whAtk->name)
            ->assertJsonPath('data.warehouse_name', $this->whAtk->name);

        $itemId = (int) $itemRes->json('data.id');

        $prRes = $this->actingAs($this->requester, 'web')
            ->postJson('/api/procurement/pr-internal', [
                'departments_id' => $this->deptOffice->id,
                'sections_id' => $this->sectionDefault->id,
                'due_date' => now()->addDays(5)->format('Y-m-d'),
                'pr_type' => 'Internal',
                'pr_category' => 'NON_PRODUCTION',
                'items' => [
                    ['items_id' => $itemId, 'quantity' => 3, 'remark' => 'Toner request'],
                ],
            ]);
        $prRes->assertStatus(201)
            ->assertJsonPath('data.pr_category', PurchaseRequisition::CATEGORY_INTERNAL)
            ->assertJsonPath('data.is_internal', true);
        $this->assertStringContainsString('/PRI-IMLI/', (string) $prRes->json('data.pr_number'));

        $this->actingAs($this->requester, 'web')
            ->get('/procurement/transactions/pr-internal')
            ->assertStatus(200);
        $this->actingAs($this->requester, 'web')
            ->get('/procurement/transactions/pr-internal/create')
            ->assertStatus(200);
    }

    public function test_request_material_supports_multiple_items_from_different_origin_warehouses(): void
    {
        $itemFromAtk = Item::create([
            'code' => 'ITM-RM-MULTI-1',
            'name' => 'Marker Spidol',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whAtk->id,
            'usage_type' => Item::USAGE_NON_PRODUCTION,
            'status' => 1,
        ]);

        $itemFromProd = Item::create([
            'code' => 'ITM-RM-MULTI-2',
            'name' => 'Safety Helmet',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whProduction->id,
            'usage_type' => Item::USAGE_PRODUCTION,
            'status' => 1,
        ]);

        DB::table('warehouse_stocks')->insert([
            [
                'items_id' => $itemFromAtk->id,
                'warehouses_id' => $this->whAtk->id,
                'quantity' => 20,
                'available_quantity' => 20,
                'allocated_quantity' => 0,
                'location_type' => 'Warehouse',
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'items_id' => $itemFromProd->id,
                'warehouses_id' => $this->whProduction->id,
                'quantity' => 30,
                'available_quantity' => 30,
                'allocated_quantity' => 0,
                'location_type' => 'Warehouse',
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
        DB::table('item_warehouse')->insert([
            ['items_id' => $itemFromAtk->id, 'warehouses_id' => $this->whAtk->id, 'quantity' => 20, 'created_at' => now(), 'updated_at' => now()],
            ['items_id' => $itemFromProd->id, 'warehouses_id' => $this->whProduction->id, 'quantity' => 30, 'created_at' => now(), 'updated_at' => now()],
        ]);

        // Create RM with 2 items from 2 different origin warehouses (without destination_location_id)
        $rmRes = $this->actingAs($this->requester, 'web')
            ->postJson('/api/warehouse/request-materials', [
                'type_of_request_id' => $this->requestType->id,
                'requestNote' => 'Multi origin warehouse request',
                'items' => [
                    [
                        'items_id' => $itemFromAtk->id,
                        'origin_warehouses_id' => $this->whAtk->id,
                        'requestQty' => 4,
                        'remark' => 'From ATK warehouse',
                    ],
                    [
                        'items_id' => $itemFromProd->id,
                        'origin_warehouses_id' => $this->whProduction->id,
                        'requestQty' => 6,
                        'remark' => 'From Production warehouse',
                    ],
                ],
            ]);

        $rmRes->assertStatus(201)
            ->assertJsonPath('data.warehouseId', $this->whAtk->id)
            ->assertJsonPath('data.items.0.origin_warehouses_id', $this->whAtk->id)
            ->assertJsonPath('data.items.0.originWarehouseName', $this->whAtk->name)
            ->assertJsonPath('data.items.0.stockQty', 20)
            ->assertJsonPath('data.items.1.origin_warehouses_id', $this->whProduction->id)
            ->assertJsonPath('data.items.1.originWarehouseName', $this->whProduction->name)
            ->assertJsonPath('data.items.1.stockQty', 30);

        $rmId = (int) $rmRes->json('data.rawId');

        // Approve Tier 1 & Tier 2 -> deducts stock from each item's origin warehouse
        $this->actingAs($this->approver1, 'web')
            ->postJson("/api/warehouse/request-materials/{$rmId}/approve", ['tier' => 1])
            ->assertOk();
        $this->actingAs($this->approver2, 'web')
            ->postJson("/api/warehouse/request-materials/{$rmId}/approve", ['tier' => 2])
            ->assertOk();

        $this->assertEquals(
            16.0,
            (float) DB::table('warehouse_stocks')
                ->where('items_id', $itemFromAtk->id)
                ->where('warehouses_id', $this->whAtk->id)
                ->value('quantity')
        );
        $this->assertEquals(
            24.0,
            (float) DB::table('warehouse_stocks')
                ->where('items_id', $itemFromProd->id)
                ->where('warehouses_id', $this->whProduction->id)
                ->value('quantity')
        );
    }

    public function test_request_material_reads_positive_pivot_stock_when_warehouse_stocks_has_stale_zero_row(): void
    {
        $itemPivot = Item::create([
            'code' => 'ITM-PIVOT-ONLY',
            'name' => 'Seeded Stock Item',
            'classifications_id' => $this->classification->id,
            'facilities_id' => $this->facilityNonKb->id,
            'units_of_measurements_id' => $this->uom->id,
            'item_types_id' => $this->itemType->id,
            'warehouses_id' => $this->whAtk->id,
            'usage_type' => Item::USAGE_NON_PRODUCTION,
            'stock' => 15,
            'status' => 1,
        ]);

        DB::table('item_warehouse')->insert([
            'items_id' => $itemPivot->id,
            'warehouses_id' => $this->whAtk->id,
            'quantity' => 15,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Simulate stale zero row with 0 allocations in warehouse_stocks
        DB::table('warehouse_stocks')->insert([
            'items_id' => $itemPivot->id,
            'warehouses_id' => $this->whAtk->id,
            'quantity' => 0,
            'available_quantity' => 0,
            'allocated_quantity' => 0,
            'location_type' => 'Warehouse',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $reportRes = $this->actingAs($this->ppic, 'web')
            ->getJson('/api/warehouse/reports/stock-item?per_page=1000&search=ITM-PIVOT-ONLY');
        $reportRes->assertOk()
            ->assertJsonPath('data.0.warehouseBalances.0.availableQuantity', 15);

        $rmRes = $this->actingAs($this->requester, 'web')
            ->postJson('/api/warehouse/request-materials', [
                'type_of_request_id' => $this->requestType->id,
                'items' => [
                    [
                        'items_id' => $itemPivot->id,
                        'origin_warehouses_id' => $this->whAtk->id,
                        'requestQty' => 5,
                    ],
                ],
            ]);
        $rmRes->assertStatus(201)
            ->assertJsonPath('data.items.0.stockQty', 15);
    }
}
