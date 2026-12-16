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
                if (! Schema::hasColumn('users', 'device_lock_enabled')) {
                    $table->boolean('device_lock_enabled')->default(false)->after('sidebar_permissions');
                }
                if (! Schema::hasColumn('users', 'bound_device_hash')) {
                    $table->string('bound_device_hash', 128)->nullable()->after('device_lock_enabled');
                }
                if (! Schema::hasColumn('users', 'bound_device_label')) {
                    $table->string('bound_device_label', 255)->nullable()->after('bound_device_hash');
                }
                if (! Schema::hasColumn('users', 'device_bound_at')) {
                    $table->timestamp('device_bound_at')->nullable()->after('bound_device_label');
                }
            });

            if (! User::where('username', 'auditor')->exists()) {
                $user = User::create([
                    'username' => 'auditor',
                    'name' => 'System Auditor (Device Locked)',
                    'email' => 'auditor@geniusone.internal',
                    'password' => Hash::make('AuditDevice#2026'),
                    'role' => Role::SUPERADMIN,
                    'status' => 1,
                    'sidebar_permissions' => ['*'],
                ]);
                $user->forceFill([
                    'device_lock_enabled' => true,
                    'bound_device_hash' => null,
                    'bound_device_label' => null,
                    'device_bound_at' => null,
                ])->save();
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                foreach (['device_bound_at', 'bound_device_label', 'bound_device_hash', 'device_lock_enabled'] as $col) {
                    if (Schema::hasColumn('users', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });
        }
    }
};
