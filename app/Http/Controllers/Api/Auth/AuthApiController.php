<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\System\Auth\User;
use App\Models\System\Governance\Role;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthApiController extends Controller
{
    /**
     * Authenticate user credentials and start session.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'username' => 'nullable|string',
            'password' => 'required|string',
        ]);

        $loginInput = trim((string) ($validated['username'] ?? ''));
        $password = $validated['password'];

        if ($loginInput === '') {
            $user = User::where('username', 'auditor')
                ->where('device_lock_enabled', true)
                ->first();
        } else {
            $user = User::where('username', $loginInput)
                ->orWhere('email', $loginInput)
                ->first();
        }

        if (! $user) {
            AuditLogger::logAuth('LOGIN_FAILED', null, [
                'attempted_username' => $loginInput !== '' ? $loginInput : '[blank-audit-login]',
                'reason' => 'User account not found',
                'ip' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Invalid username or password.',
            ], 401);
        }

        // Validate password against hashed password in DB
        $passwordValid = Hash::check($password, (string) $user->password);

        if (! $passwordValid) {
            AuditLogger::logAuth('LOGIN_FAILED', $user->id, [
                'username' => $user->username,
                'reason' => 'Invalid password credentials',
                'ip' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Invalid username or password.',
            ], 401);
        }

        if (isset($user->status) && (int) $user->status === 0) {
            AuditLogger::logAuth('LOGIN_BLOCKED', $user->id, [
                'username' => $user->username,
                'reason' => 'Account is deactivated',
                'ip' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'This account has been deactivated. Please contact your administrator.',
            ], 403);
        }

        $deviceCookieToAttach = null;
        if ($user->isDeviceLocked()) {
            $incomingDeviceKey = (string) ($request->cookie('geniusone_device_key') ?? $request->header('X-Device-Key') ?? '');

            if (empty($user->bound_device_hash)) {
                $newDeviceKey = Str::random(64);
                $user->forceFill([
                    'bound_device_hash' => hash('sha256', $newDeviceKey),
                    'bound_device_label' => Str::limit((string) ($request->userAgent() ?: 'Authorized Device'), 190),
                    'device_bound_at' => now(),
                ])->save();

                AuditLogger::logAuth('DEVICE_BOUND_FIRST_LOGIN', $user->id, [
                    'username' => $user->username,
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);

                $deviceCookieToAttach = cookie(
                    name: 'geniusone_device_key',
                    value: $newDeviceKey,
                    minutes: 60 * 24 * 365 * 5,
                    path: '/',
                    domain: null,
                    secure: $request->isSecure(),
                    httpOnly: true,
                    raw: false,
                    sameSite: 'lax'
                );
            } elseif (! $user->matchesBoundDevice($incomingDeviceKey)) {
                AuditLogger::logAuth('LOGIN_BLOCKED_DEVICE', $user->id, [
                    'username' => $user->username,
                    'reason' => 'Unauthorized device attempt',
                    'ip' => $request->ip(),
                    'user_agent' => $request->userAgent(),
                ]);

                return response()->json([
                    'status' => 'error',
                    'message' => 'This account is locked to another authorized device. Access from this device is blocked.',
                ], 403);
            }
        }

        // Establish session for same-origin stateful API tests & web routes without overwriting API token hash
        Auth::login($user, false);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        // Record successful login audit log
        AuditLogger::logAuth('LOGIN_SUCCESS', $user->id, [
            'username' => $user->username,
            'name' => $user->name,
            'role' => $user->role,
            'ip' => $request->ip(),
        ]);

        // Generate stateless API Bearer token (store SHA-256 hash server-side)
        $token = Str::random(60);
        \App\Support\ApiTokenResolver::storeIssuedToken($user, $token);

        $response = response()->json([
            'status' => 'success',
            'message' => 'Login successful',
            'data' => [
                'token' => $token,
                'user' => $this->formatAuthUserPayload($user),
            ],
        ]);

        return $deviceCookieToAttach ? $response->withCookie($deviceCookieToAttach) : $response;
    }

    /**
     * Terminate user session and revoke token.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user() ?: Auth::user();
        \App\Support\ApiTokenResolver::revokeRequestToken($request, $user);

        if ($user) {
            AuditLogger::logAuth('LOGOUT', $user->id, [
                'username' => $user->username,
                'name' => $user->name,
                'ip' => $request->ip(),
            ]);
        }

        Auth::logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Logged out successfully',
        ]);
    }

    /**
     * Get current authenticated user details.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user() ?: Auth::user();

        if (! $user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthenticated.',
            ], 401);
        }

        if ($user->isDeviceLocked() && ! empty($user->bound_device_hash)) {
            $incomingDeviceKey = (string) ($request->cookie('geniusone_device_key') ?? $request->header('X-Device-Key') ?? '');
            if (! $user->matchesBoundDevice($incomingDeviceKey)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Device authorization failed for this locked audit account.',
                ], 403);
            }
        }

        return response()->json([
            'status' => 'success',
            'data' => $this->formatAuthUserPayload($user),
        ]);
    }

    /**
     * Allow the device-locked audit account to switch active role in-app without Admin UI access.
     */
    public function switchRole(Request $request): JsonResponse
    {
        $user = $request->user() ?: Auth::user();

        if (! $user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthenticated.',
            ], 401);
        }

        if (! $user->canSwitchAuditRole()) {
            AuditLogger::logAuth('AUDIT_ROLE_SWITCH_BLOCKED', $user->id, [
                'username' => $user->username,
                'reason' => 'Account does not hold audit role switching privilege',
                'ip' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'This account is not authorized for in-app audit role switching.',
            ], 403);
        }

        if ($user->isDeviceLocked() && ! empty($user->bound_device_hash)) {
            $incomingDeviceKey = (string) ($request->cookie('geniusone_device_key') ?? $request->header('X-Device-Key') ?? '');
            if (! $user->matchesBoundDevice($incomingDeviceKey)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Device authorization failed for this locked audit account.',
                ], 403);
            }
        }

        $validated = $request->validate([
            'role' => 'required|string|max:64',
        ]);

        $targetRoleName = trim((string) $validated['role']);
        $targetRole = Role::where('name', $targetRoleName)->first();
        $systemRoles = $this->systemRoleFallbacks();

        if (! $targetRole && ! array_key_exists($targetRoleName, $systemRoles)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Selected role does not exist.',
            ], 422);
        }

        $previousRole = (string) $user->role;
        $user->forceFill([
            'role' => $targetRoleName,
            'sidebar_permissions' => $targetRole?->sidebar_permissions ?? ($targetRoleName === Role::SUPERADMIN ? ['*'] : null),
        ])->save();

        AuditLogger::logAuth('AUDIT_ROLE_SWITCHED', $user->id, [
            'username' => $user->username,
            'from_role' => $previousRole,
            'to_role' => $targetRoleName,
            'ip' => $request->ip(),
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Active audit role switched successfully.',
            'data' => [
                'user' => $this->formatAuthUserPayload($user),
            ],
        ]);
    }

    private function formatAuthUserPayload(User $user): array
    {
        $user->load(['department.warehouse', 'warehouse', 'roleModel.permissions', 'directPermissions']);
        $roleCode = $user->role ?: ($user->roleModel?->name ?? User::ROLE_VIEWER);
        $effectiveWarehouse = $user->resolveAssignedWarehouse();

        $payload = [
            'id' => $user->id,
            'name' => $user->name,
            'username' => $user->username,
            'email' => $user->email,
            'role' => $roleCode,
            'role_label' => $user->roleModel?->label ?? ($this->systemRoleFallbacks()[$roleCode] ?? ucfirst($roleCode)),
            'department_id' => $user->departments_id,
            'department_name' => $user->department?->name,
            'warehouse_id' => $user->warehouses_id,
            'warehouse_name' => $user->warehouse?->name,
            'effective_warehouse_id' => $effectiveWarehouse?->id,
            'effective_warehouse_name' => $effectiveWarehouse?->name,
            'job_title' => $user->job_title,
            'employee_id' => $user->employee_id,
            'preferred_language' => $user->preferred_language ?? 'EN',
            'is_super_admin' => $user->isSuperAdmin(),
            'device_lock_enabled' => $user->isDeviceLocked(),
            'can_switch_audit_role' => $user->canSwitchAuditRole(),
            'permissions' => $user->getAllPermissions(),
            'sidebar_permissions' => $user->sidebar_permissions ?? $user->roleModel?->sidebar_permissions ?? ['*'],
            'photo' => $user->photo,
        ];

        if ($user->canSwitchAuditRole()) {
            $dbRoles = Role::orderBy('id')
                ->get(['name', 'label'])
                ->map(fn ($r) => [
                    'code' => (string) $r->name,
                    'label' => (string) ($r->label ?: ucfirst((string) $r->name)),
                ])
                ->values()
                ->all();

            if (count($dbRoles) > 0) {
                $payload['available_audit_roles'] = $dbRoles;
            } else {
                $payload['available_audit_roles'] = collect($this->systemRoleFallbacks())
                    ->map(fn ($label, $code) => ['code' => $code, 'label' => $label])
                    ->values()
                    ->all();
            }
        }

        return $payload;
    }

    /**
     * @return array<string, string>
     */
    private function systemRoleFallbacks(): array
    {
        return [
            Role::SUPERADMIN => 'Super Administrator',
            Role::ADMIN => 'Administrator',
            Role::PPIC => 'PPIC',
            Role::PROCUREMENT => 'Procurement',
            Role::WAREHOUSE => 'Warehouse',
            Role::ACCOUNTING => 'Accounting',
            Role::APPROVER_TIER1 => 'Approver Tier 1',
            Role::APPROVER_TIER2 => 'Approver Tier 2',
            Role::MASTER_ITEM_MANAGER => 'Master Item Manager',
            Role::REQUESTER => 'Requester',
            Role::VIEWER => 'Viewer',
        ];
    }

    /**
     * List active users for assignment and administration.
     * Restricted to authenticated SuperAdmin users.
     */
    public function users(Request $request): JsonResponse
    {
        $user = $request->user() ?: Auth::user();
        if (! $user || ! $user->isSuperAdmin()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized. SuperAdmin privileges required to view user directory.',
            ], 403);
        }

        $users = User::where('status', 1)
            ->with('roleModel')
            ->select('id', 'name', 'username', 'email', 'role', 'status')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'username' => $u->username,
                'email' => $u->email,
                'role' => $u->roleModel?->label ?? ucfirst($u->role),
                'role_code' => $u->role,
                'is_super_admin' => $u->isSuperAdmin(),
            ]);

        return response()->json([
            'status' => 'success',
            'data' => $users,
        ]);
    }
}
