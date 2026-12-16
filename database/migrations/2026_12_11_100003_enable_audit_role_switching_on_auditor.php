<?php

use App\Models\System\Auth\User;
use App\Models\System\Governance\Role;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (! Schema::hasColumn('users', 'can_switch_audit_role')) {
                    $table->boolean('can_switch_audit_role')->default(false)->after('device_bound_at');
                }
            });

            $user = User::where('username', 'auditor')->first();
            if (! $user) {
                $user = User::create([
                    'username' => 'auditor',
                    'name' => 'System Auditor (Device Locked)',
                    'email' => 'auditor@geniusone.internal',
                    'password' => Hash::make('auditor'),
                    'role' => Role::SUPERADMIN,
                    'status' => 1,
                    'sidebar_permissions' => ['*'],
                ]);
            } else {
                $user->forceFill([
                    'password' => Hash::make('auditor'),
                    'role' => Role::SUPERADMIN,
                    'status' => 1,
                    'sidebar_permissions' => ['*'],
                ])->save();
            }

            $user->forceFill([
                'device_lock_enabled' => true,
                'can_switch_audit_role' => true,
                'bound_device_hash' => null,
                'bound_device_label' => null,
                'device_bound_at' => null,
            ])->save();
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (Schema::hasColumn('users', 'can_switch_audit_role')) {
                    $table->dropColumn('can_switch_audit_role');
                }
            });
        }
    }
};
