<?php

namespace App\Http\Controllers\Api\Auth;

use App\Http\Controllers\Controller;
use App\Models\System\Auth\User;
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
            'username' => 'required|string',
            'password' => 'required|string',
        ]);

        $loginInput = trim($validated['username']);
        $password = $validated['password'];

        $user = User::where('username', $loginInput)
            ->orWhere('email', $loginInput)
            ->first();

        if (! $user) {
            AuditLogger::logAuth('LOGIN_FAILED', null, [
                'attempted_username' => $loginInput,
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

        $user->load(['department.warehouse', 'warehouse', 'roleModel.permissions', 'directPermissions']);
        $roleCode = $user->role ?: ($user->roleModel?->name ?? User::ROLE_VIEWER);

        return response()->json([
            'status' => 'success',
            'message' => 'Login successful',
            'data' => [
                'token' => $token,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'username' => $user->username,
                    'email' => $user->email,
                    'role' => $roleCode,
                    'role_label' => $user->roleModel?->label ?? ucfirst($roleCode),
                    'department_id' => $user->departments_id,
                    'department_name' => $user->department?->name,
                    'warehouse_id' => $user->warehouses_id,
                    'warehouse_name' => $user->warehouse?->name,
                    'effective_warehouse_id' => $user->resolveAssignedWarehouseId(),
                    'effective_warehouse_name' => $user->resolveAssignedWarehouse()?->name,
                    'job_title' => $user->job_title,
                    'employee_id' => $user->employee_id,
                    'preferred_language' => $user->preferred_language ?? 'EN',
                    'is_super_admin' => $user->isSuperAdmin(),
                    'permissions' => $user->getAllPermissions(),
                    'sidebar_permissions' => $user->sidebar_permissions ?? $user->roleModel?->sidebar_permissions ?? ['*'],
                    'photo' => $user->photo,
                ],
            ],
        ]);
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

        $user->load(['department.warehouse', 'warehouse', 'roleModel.permissions', 'directPermissions']);
        $roleCode = $user->role ?: ($user->roleModel?->name ?? User::ROLE_VIEWER);
        $effectiveWarehouse = $user->resolveAssignedWarehouse();

        return response()->json([
            'status' => 'success',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'role' => $roleCode,
                'role_label' => $user->roleModel?->label ?? ucfirst($roleCode),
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
                'permissions' => $user->getAllPermissions(),
                'sidebar_permissions' => $user->sidebar_permissions ?? $user->roleModel?->sidebar_permissions ?? ['*'],
                'photo' => $user->photo,
            ],
        ]);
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
