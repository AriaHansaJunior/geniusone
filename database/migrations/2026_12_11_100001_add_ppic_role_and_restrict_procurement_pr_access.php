<?php

use App\Models\System\Auth\User;
use App\Models\System\Governance\Permission;
use App\Models\System\Governance\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('permissions')) {
            return;
        }

        // Ensure PPIC role exists with PR & PR Internal sidebar and action permissions
        $ppicSidebar = [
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
        ];

        $ppicRole = Role::updateOrCreate(
            ['name' => Role::PPIC],
            [
                'label' => 'PPIC Officer',
                'description' => 'Production Planning & Inventory Control staff responsible for PR, PR Internal, and material requisitions',
                'sidebar_permissions' => $ppicSidebar,
                'is_system' => true,
            ]
        );

        foreach (['view', 'create', 'update', 'delete'] as $action) {
            Permission::firstOrCreate(
                ['name' => "pr.{$action}"],
                [
                    'module' => 'pr',
                    'action' => $action,
                    'label' => ucfirst($action).' Purchase Requisition',
                ]
            );
        }

        $ppicPermIds = Permission::where(function ($q) {
            $q->whereIn('module', ['pr', 'rm'])
                ->whereIn('action', ['view', 'create', 'update', 'delete'])
                ->orWhere(function ($sq) {
                    $sq->whereIn('module', ['po', 'master_item'])
                        ->where('action', 'view');
                })
                ->orWhereIn('module', ['reports', 'inventory']);
        })->pluck('id')->all();
        $ppicRole->permissions()->sync($ppicPermIds);

        // Restrict Procurement role from accessing PR & PR Internal pages/actions
        $procRole = Role::where('name', Role::PROCUREMENT)->first();
        if ($procRole) {
            $currentSidebar = is_array($procRole->sidebar_permissions) ? $procRole->sidebar_permissions : [];
            if (empty($currentSidebar) || in_array('*', $currentSidebar, true)) {
                $filteredSidebar = [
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
                    'po',
                    'report',
                    'pr-report',
                    'po-report',
                ];
            } else {
                $filteredSidebar = array_values(array_filter(
                    $currentSidebar,
                    fn ($item) => ! in_array($item, ['pr', 'pr-internal'], true)
                ));
            }
            $procRole->update(['sidebar_permissions' => $filteredSidebar]);

            $prPermIds = Permission::where('module', 'pr')->pluck('id')->all();
            if (! empty($prPermIds)) {
                $procRole->permissions()->detach($prPermIds);
            }
        }

        if (Schema::hasTable('users')) {
            User::where('role', Role::PROCUREMENT)->get()->each(function (User $u) {
                if (is_array($u->sidebar_permissions)) {
                    $cleaned = array_values(array_filter(
                        $u->sidebar_permissions,
                        fn ($item) => ! in_array($item, ['pr', 'pr-internal'], true)
                    ));
                    $u->update(['sidebar_permissions' => $cleaned]);
                }
            });

            if (! User::where('username', 'ppic')->exists()) {
                User::create([
                    'username' => 'ppic',
                    'name' => 'PPIC Officer',
                    'email' => 'ppic@geniusone.internal',
                    'password' => Hash::make('secret123'),
                    'role' => Role::PPIC,
                    'status' => 1,
                ]);
            }
        }
    }

    public function down(): void
    {
        // Keep data intact on rollback
    }
};
