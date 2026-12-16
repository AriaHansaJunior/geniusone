<?php

use App\Models\System\Auth\User;
use App\Models\System\Governance\Permission;
use App\Models\System\Governance\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('permissions')) {
            return;
        }

        // 1. Ensure PR Internal permissions exist and are granted to all roles
        $prInternalPermIds = [];
        foreach (['view', 'create', 'update', 'delete'] as $action) {
            $perm = Permission::firstOrCreate(
                ['name' => "pr_internal.{$action}"],
                [
                    'module' => 'pr_internal',
                    'action' => $action,
                    'label' => ucfirst($action).' PR Internal',
                ]
            );
            $prInternalPermIds[] = $perm->id;
        }

        $standardPrMutationIds = Permission::where('module', 'pr')
            ->whereIn('action', ['create', 'update', 'delete'])
            ->pluck('id')
            ->all();
        $allPrPermIds = Permission::where('module', 'pr')->pluck('id')->all();

        foreach (Role::with('permissions')->get() as $role) {
            $role->permissions()->syncWithoutDetaching($prInternalPermIds);

            $roleName = (string) $role->name;
            if (! in_array($roleName, [Role::SUPERADMIN, Role::PPIC], true)) {
                if (in_array($roleName, [Role::APPROVER_TIER1, Role::APPROVER_TIER2], true)) {
                    // Approvers retain view & approve/unapprove authority, never create/update/delete
                    if (! empty($standardPrMutationIds)) {
                        $role->permissions()->detach($standardPrMutationIds);
                    }
                } elseif (! empty($allPrPermIds)) {
                    // Non-PPIC operational roles cannot mutate or manage Standard PR
                    $keepView = $roleName === Role::ACCOUNTING
                        ? Permission::where('name', 'pr.view')->pluck('id')->all()
                        : [];
                    $detachIds = array_values(array_diff($allPrPermIds, $keepView));
                    if (! empty($detachIds)) {
                        $role->permissions()->detach($detachIds);
                    }
                }
            }

            // Update explicit sidebar_permissions: every role sees pr-internal; only PPIC/SuperAdmin see pr
            if (is_array($role->sidebar_permissions)) {
                $sidebar = $role->sidebar_permissions;
                if (! in_array('*', $sidebar, true) && ! in_array('pr-internal', $sidebar, true)) {
                    $sidebar[] = 'pr-internal';
                }
                if (! in_array($roleName, [Role::SUPERADMIN, Role::PPIC], true)) {
                    $sidebar = array_values(array_filter(
                        $sidebar,
                        fn ($item) => $item !== 'pr'
                    ));
                }
                $role->update(['sidebar_permissions' => array_values(array_unique($sidebar))]);
            }
        }

        // 2. Clean user-level custom sidebar overrides if present
        if (Schema::hasTable('users')) {
            User::all()->each(function (User $u) {
                if (! is_array($u->sidebar_permissions)) {
                    return;
                }
                $sidebar = $u->sidebar_permissions;
                if (! in_array('*', $sidebar, true) && ! in_array('pr-internal', $sidebar, true)) {
                    $sidebar[] = 'pr-internal';
                }
                if (! $u->isSuperAdmin() && $u->role !== Role::PPIC) {
                    $sidebar = array_values(array_filter(
                        $sidebar,
                        fn ($item) => $item !== 'pr'
                    ));
                }
                $u->update(['sidebar_permissions' => array_values(array_unique($sidebar))]);
            });
        }
    }

    public function down(): void
    {
        // Keep data intact on rollback
    }
};
