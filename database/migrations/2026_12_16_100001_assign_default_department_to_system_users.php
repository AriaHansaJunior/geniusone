<?php

use App\Models\Master\Organization\Department;
use App\Models\System\Auth\User;
use App\Models\System\Governance\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('users') || ! Schema::hasTable('departments')) {
            return;
        }

        $ppicDept = Department::where('name', 'PPIC')->first()
            ?? Department::where('name', 'like', '%PPIC%')->first();

        if (! $ppicDept) {
            $ppicDept = Department::create([
                'name' => 'PPIC',
                'status' => 1,
            ]);
        }

        // Ensure PPIC Officer / PPIC role accounts have a valid Department assigned for RM & PR workflows
        User::where(function ($q) {
            $q->where('role', Role::PPIC)->orWhere('username', 'ppic');
        })->whereNull('departments_id')->update([
            'departments_id' => $ppicDept->id,
        ]);

        // Also backfill other system accounts with no department to matching departments when present
        $roleDeptMap = [
            Role::PROCUREMENT => ['PROCUREMENT', 'PURCHASING'],
            Role::WAREHOUSE => ['LOGISTICS', 'PPIC & Logistik'],
            'accounting' => ['ACC', 'ACCOUNTING'],
            'admin' => ['IT'],
            'superadmin' => ['IT', 'PPIC'],
        ];

        foreach ($roleDeptMap as $roleName => $candidates) {
            $dept = Department::whereIn('name', $candidates)->first();
            if ($dept) {
                User::where('role', $roleName)
                    ->whereNull('departments_id')
                    ->update(['departments_id' => $dept->id]);
            }
        }
    }

    public function down(): void
    {
        // Keep department assignments intact on rollback
    }
};
