<?php

namespace Database\Seeders;

use App\Models\System\Auth\User;
use App\Models\System\Governance\Permission;
use App\Models\System\Governance\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class GovernanceAndRbacSeeder extends Seeder
{
    public function run(): void
    {
        $this->command?->info('Seeding Governance & RBAC System (BE-01 & BE-02)...');

        // 1. ROLES
        $rolesData = [
            [
                'name' => Role::SUPERADMIN,
                'label' => 'Super Administrator',
                'description' => 'Unrestricted master access with full user, permission, and workflow authority',
                'sidebar_permissions' => ['*'],
                'is_system' => true,
            ],
            [
                'name' => Role::ADMIN,
                'label' => 'Operations Administrator',
                'description' => 'System administrative manager for day-to-day operations',
                'sidebar_permissions' => ['*'],
                'is_system' => true,
            ],
            [
                'name' => Role::APPROVER_TIER1,
                'label' => 'Approver Tier 1 (Section / Dept Head)',
                'description' => 'First stage reviewer and approver for operational documents',
                'sidebar_permissions' => ['*'],
                'is_system' => true,
            ],
            [
                'name' => Role::APPROVER_TIER2,
                'label' => 'Approver Tier 2 (Director / GM / Division Head)',
                'description' => 'Final approving authority releasing documents for downstream execution',
                'sidebar_permissions' => ['*'],
                'is_system' => true,
            ],
            [
                'name' => Role::PROCUREMENT,
                'label' => 'Procurement Officer',
                'description' => 'Purchasing staff responsible for PO creation, supplier relations, PR Internal, and Master Item management',
                'sidebar_permissions' => [
                    'dashboard',
                    'stock-notification-master',
                    'supplier',
                    'payment-term',
                    'purchase-category',
                    'delivery-terms',
                    'additional-costs',
                    'pph',
                    'pph-type',
                    'rafaksi-type',
                    'job-number',
                    'item',
                    'pr-internal',
                    'po',
                    'report',
                    'pr-report',
                    'po-report',
                ],
                'is_system' => true,
            ],
            [
                'name' => Role::PPIC,
                'label' => 'PPIC Officer',
                'description' => 'Production Planning & Inventory Control staff responsible for PR, PR Internal, and material requisitions',
                'sidebar_permissions' => [
                    'dashboard',
                    'stock-notification-master',
                    'item',
                    'pr',
                    'pr-internal',
                    'report',
                    'pr-report',
                    'po-report',
                    'wh-req-material',
                    'transfer-stock-return',
                ],
                'is_system' => true,
            ],
            [
                'name' => Role::ACCOUNTING,
                'label' => 'Accounting & Finance Officer',
                'description' => 'Financial staff responsible for costing, tax verification, and Master Item management',
                'sidebar_permissions' => ['*'],
                'is_system' => true,
            ],
            [
                'name' => Role::MASTER_ITEM_MANAGER,
                'label' => 'Master Item Specialist',
                'description' => 'Dedicated master data manager maintaining item specifications, customs classifications, and facilities',
                'sidebar_permissions' => ['*'],
                'is_system' => true,
            ],
            [
                'name' => Role::WAREHOUSE,
                'label' => 'Warehouse & Inventory Officer',
                'description' => 'Logistics staff responsible for gate receiving (RN), BPB, and RM issuance',
                'sidebar_permissions' => [
                    'dashboard',
                    'stock-notification-master',
                    'pr-internal',
                    'exim-receive-note',
                    'exim-receive-note-return',
                    'exim-doc-history',
                    'wh-master-warehouse',
                    'wh-type-of-request',
                    'wh-destination-location',
                    'wh-req-material',
                    'transfer-stock-return',
                    'wh-adj-stock',
                    'warehouse',
                    'warehouse-move-location',
                    'wh-stock-item',
                    'wh-stock-card',
                    'wh-report-operational',
                ],
                'is_system' => true,
            ],
            [
                'name' => Role::REQUESTER,
                'label' => 'Department Requisitioner',
                'description' => 'Staff creating purchase and material requisitions for departmental needs',
                'sidebar_permissions' => ['*'],
                'is_system' => false,
            ],
            [
                'name' => Role::VIEWER,
                'label' => 'Auditor / Read-Only Viewer',
                'description' => 'Read-only access for compliance, reporting, and audit verification',
                'sidebar_permissions' => ['*'],
                'is_system' => false,
            ],
        ];

        $roles = [];
        foreach ($rolesData as $rd) {
            $roles[$rd['name']] = Role::updateOrCreate(['name' => $rd['name']], $rd);
        }

        // 2. PERMISSIONS DEFINITION (BE-02)
        $modules = [
            'pr' => 'Purchase Requisition',
            'pr_internal' => 'PR Internal',
            'po' => 'Purchase Order',
            'rn' => 'Receive Note (Gate Receiving)',
            'bpb' => 'BPB (Warehouse Inbound)',
            'rm' => 'Request Material',
            'return' => 'Receive Note Return',
        ];

        $allPermissions = [];

        // Operational Document Permissions: CRUD + 4 Approval Actions
        foreach ($modules as $modKey => $modLabel) {
            $actions = [
                'view' => "View {$modLabel} list and details",
                'create' => "Create new {$modLabel}",
                'update' => "Edit {$modLabel} (Draft / Revision)",
                'delete' => "Delete {$modLabel}",
                'approve_1' => "Perform Stage 1 Approval for {$modLabel}",
                'unapprove_1' => "Rollback Stage 1 Approval for {$modLabel}",
                'approve_2' => "Perform Stage 2 (Final) Approval for {$modLabel}",
                'unapprove_2' => "Rollback Stage 2 Approval for {$modLabel}",
            ];

            foreach ($actions as $actKey => $actLabel) {
                $permName = "{$modKey}.{$actKey}";
                $allPermissions[$permName] = Permission::updateOrCreate(
                    ['name' => $permName],
                    [
                        'module' => $modKey,
                        'action' => $actKey,
                        'label' => $actLabel,
                    ]
                );
            }
        }

        // Master Data Permissions (CRUD Only — Master has NO approval)
        $masterModules = [
            'master_supplier' => 'Master Supplier',
            'master_item' => 'Master Item & Material',
            'master_warehouse' => 'Master Warehouse & Coordinates',
            'master_department' => 'Master Department & Section',
            'master_finance' => 'Master Finance (Payment Term, PPh, Currency)',
        ];

        foreach ($masterModules as $mKey => $mLabel) {
            foreach (['view', 'create', 'update', 'delete'] as $act) {
                $permName = "{$mKey}.{$act}";
                $allPermissions[$permName] = Permission::updateOrCreate(
                    ['name' => $permName],
                    [
                        'module' => $mKey,
                        'action' => $act,
                        'label' => ucfirst($act)." {$mLabel}",
                    ]
                );
            }
        }

        // Administrative & Governance Permissions
        $adminPermissions = [
            'users.view' => ['admin_users', 'view', 'View Users list and profile'],
            'users.create' => ['admin_users', 'create', 'Create new User accounts'],
            'users.update' => ['admin_users', 'update', 'Edit User details and roles'],
            'users.delete' => ['admin_users', 'delete', 'Deactivate or delete User accounts'],
            'users.reset_password' => ['admin_users', 'update', 'Reset User password'],
            'roles.manage' => ['admin_rbac', 'update', 'Manage Roles and assign Permissions'],
            'audit.view' => ['admin_audit', 'view', 'View System Audit Logs and History'],
            'reports.view' => ['reports', 'view', 'View Traceability and Operational Reports'],
            'reports.export' => ['reports', 'export', 'Export Reports and Data to XLSX / PDF'],
            'inventory.view' => ['inventory', 'view', 'View Stock Cards and Warehouse Balances'],
            'inventory.adjust' => ['inventory', 'update', 'Perform Physical Stock Adjustments'],
        ];

        foreach ($adminPermissions as $pName => $pConfig) {
            $allPermissions[$pName] = Permission::updateOrCreate(
                ['name' => $pName],
                [
                    'module' => $pConfig[0],
                    'action' => $pConfig[1],
                    'label' => $pConfig[2],
                ]
            );
        }

        // 3. ROLE-PERMISSION MAPPINGS
        $prInternalCrudIds = Permission::where('module', 'pr_internal')
            ->whereIn('action', ['view', 'create', 'update', 'delete'])
            ->pluck('id')
            ->toArray();

        // Superadmin: receives all permissions; Admin receives all except Standard PR mutations (PPIC-only)
        $roles[Role::SUPERADMIN]->permissions()->sync(array_values(array_map(fn ($p) => $p->id, $allPermissions)));
        $adminPermIds = Permission::where(function ($q) {
            $q->where('module', '!=', 'pr')
                ->orWhereNotIn('action', ['create', 'update', 'delete']);
        })->pluck('id')->toArray();
        $roles[Role::ADMIN]->permissions()->sync($adminPermIds);

        // Approver Tier 1
        $tier1Perms = Permission::where(function ($q) {
            $q->whereIn('action', ['view', 'approve_1', 'unapprove_1'])
                ->orWhereIn('module', ['reports', 'inventory']);
        })->pluck('id')->toArray();
        $roles[Role::APPROVER_TIER1]->permissions()->sync(array_values(array_unique(array_merge($tier1Perms, $prInternalCrudIds))));

        // Approver Tier 2
        $tier2Perms = Permission::where(function ($q) {
            $q->whereIn('action', ['view', 'approve_2', 'unapprove_2'])
                ->orWhereIn('module', ['reports', 'inventory']);
        })->pluck('id')->toArray();
        $roles[Role::APPROVER_TIER2]->permissions()->sync(array_values(array_unique(array_merge($tier2Perms, $prInternalCrudIds))));

        // Procurement Staff (PO, Master Supplier, Master Item & PR Internal — Standard PR is PPIC-only)
        $procPerms = Permission::where(function ($q) {
            $q->whereIn('module', ['po', 'master_supplier', 'master_item'])
                ->whereIn('action', ['view', 'create', 'update', 'delete'])
                ->orWhereIn('module', ['reports']);
        })->pluck('id')->toArray();
        $roles[Role::PROCUREMENT]->permissions()->sync(array_values(array_unique(array_merge($procPerms, $prInternalCrudIds))));

        // PPIC Officer (Standard PR, PR Internal & Request Material access)
        $ppicPerms = Permission::where(function ($q) {
            $q->whereIn('module', ['pr', 'rm'])
                ->whereIn('action', ['view', 'create', 'update', 'delete'])
                ->orWhere(function ($sq) {
                    $sq->whereIn('module', ['po', 'master_item'])
                        ->where('action', 'view');
                })
                ->orWhereIn('module', ['reports', 'inventory']);
        })->pluck('id')->toArray();
        $roles[Role::PPIC]->permissions()->sync(array_values(array_unique(array_merge($ppicPerms, $prInternalCrudIds))));

        // Accounting Staff (includes Master Item and Finance management)
        $accPerms = Permission::where(function ($q) {
            $q->whereIn('module', ['master_item', 'master_finance', 'master_supplier'])
                ->whereIn('action', ['view', 'create', 'update', 'delete'])
                ->orWhereIn('module', ['reports', 'pr', 'po'])
                ->whereIn('action', ['view']);
        })->pluck('id')->toArray();
        $roles[Role::ACCOUNTING]->permissions()->sync(array_values(array_unique(array_merge($accPerms, $prInternalCrudIds))));

        // Dedicated Master Item Manager (Full Master Item authority)
        $itemMgrPerms = Permission::where(function ($q) {
            $q->where('module', 'master_item')
                ->orWhere('module', 'master_supplier');
        })->pluck('id')->toArray();
        $roles[Role::MASTER_ITEM_MANAGER]->permissions()->sync(array_values(array_unique(array_merge($itemMgrPerms, $prInternalCrudIds))));

        // Warehouse Staff
        $whPerms = Permission::where(function ($q) {
            $q->whereIn('module', ['rn', 'bpb', 'rm', 'return', 'master_warehouse', 'inventory'])
                ->whereIn('action', ['view', 'create', 'update', 'delete'])
                ->orWhereIn('module', ['reports']);
        })->pluck('id')->toArray();
        $roles[Role::WAREHOUSE]->permissions()->sync(array_values(array_unique(array_merge($whPerms, $prInternalCrudIds))));

        // Requisitioner (PR Internal + Request Material — Standard PR is PPIC-only)
        $reqPerms = Permission::where(function ($q) {
            $q->whereIn('module', ['rm'])
                ->whereIn('action', ['view', 'create', 'update']);
        })->pluck('id')->toArray();
        $roles[Role::REQUESTER]->permissions()->sync(array_values(array_unique(array_merge($reqPerms, $prInternalCrudIds))));

        // Viewer (Read-only + PR Internal participation for all users)
        $viewPerms = Permission::where('action', 'view')
            ->where('module', '!=', 'pr')
            ->pluck('id')
            ->toArray();
        $roles[Role::VIEWER]->permissions()->sync(array_values(array_unique(array_merge($viewPerms, $prInternalCrudIds))));

        // 4. ENSURE REAL ENTERPRISE USERS & PERSONAS (BE-01)
        $enterpriseUsers = [
            [
                'username' => 'superadmin',
                'name' => 'Super Administrator GeniusOne',
                'email' => 'superadmin@geniusone.internal',
                'role' => Role::SUPERADMIN,
            ],
            [
                'username' => 'admin',
                'name' => 'Administrator GeniusOne',
                'email' => 'admin@geniusone.internal',
                'role' => Role::SUPERADMIN,
            ],
            [
                'username' => 'rizky.aditya',
                'name' => 'Rizky Aditya',
                'email' => 'rizky.aditya@geniusone.internal',
                'role' => Role::ADMIN,
            ],
            [
                'username' => 'arsyeila',
                'name' => 'Arsyeila Putri',
                'email' => 'arsyeila.putri@geniusone.internal',
                'role' => Role::PROCUREMENT,
            ],
            [
                'username' => 'ppic',
                'name' => 'PPIC Officer',
                'email' => 'ppic@geniusone.internal',
                'role' => Role::PPIC,
            ],
            [
                'username' => 'yustina',
                'name' => 'Yustina',
                'email' => 'yustina@geniusone.internal',
                'role' => Role::APPROVER_TIER1,
            ],
            [
                'username' => 'awi.l',
                'name' => 'Awi L',
                'email' => 'awi.l@geniusone.internal',
                'role' => Role::APPROVER_TIER2,
            ],
            [
                'username' => 'bambang.s',
                'name' => 'Bambang Sudarmono',
                'email' => 'bambang.s@geniusone.internal',
                'role' => Role::WAREHOUSE,
            ],
            [
                'username' => 'budi.s',
                'name' => 'Budi Santoso',
                'email' => 'budi.s@geniusone.internal',
                'role' => Role::WAREHOUSE,
            ],
            [
                'username' => 'hendra_mgr',
                'name' => 'Hendra Setiawan',
                'email' => 'hendra@geniusone.internal',
                'role' => Role::APPROVER_TIER1,
            ],
            [
                'username' => 'viewer_test',
                'name' => 'Auditor / Read-Only Viewer',
                'email' => 'viewer@geniusone.internal',
                'role' => Role::VIEWER,
            ],
        ];

        foreach ($enterpriseUsers as $eu) {
            User::updateOrCreate(
                ['username' => $eu['username']],
                [
                    'name' => $eu['name'],
                    'email' => $eu['email'],
                    'password' => Hash::make('secret123'),
                    'role' => $eu['role'],
                    'status' => 1,
                ]
            );
        }

        // Ensure user ID 1 is also superadmin
        $user1 = User::find(1);
        if ($user1 && $user1->role !== Role::SUPERADMIN) {
            $user1->update(['role' => Role::SUPERADMIN]);
        }

        $this->command?->info('Governance & RBAC System Seeding Completed successfully!');
    }
}
