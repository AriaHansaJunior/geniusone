<?php

use App\Models\System\Auth\User;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('audit:reset-device {username=auditor}', function (string $username) {
    $user = User::where('username', $username)->first();
    if (! $user) {
        $this->error("User '{$username}' not found.");

        return 1;
    }

    $user->forceFill([
        'device_lock_enabled' => true,
        'bound_device_hash' => null,
        'bound_device_label' => null,
        'device_bound_at' => null,
    ])->save();

    $this->info("Device binding reset for '{$user->username}'. Next login will bind the new device.");

    return 0;
})->purpose('Reset device binding on a device-locked audit account');
