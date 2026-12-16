<?php

namespace App\Models\System\Auth;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Models\Master\Organization\Department;
use App\Models\System\Governance\Permission;
use App\Models\System\Governance\Role;
use App\Models\Warehouse\Facility\Warehouse;
use App\Traits\LogsActivity;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['username', 'name', 'email', 'password', 'photo', 'role', 'departments_id', 'warehouses_id', 'job_title', 'employee_id', 'preferred_language', 'status', 'sidebar_permissions'])]
#[Hidden(['password', 'remember_token', 'bound_device_hash'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, LogsActivity, Notifiable, SoftDeletes;

    public const ROLE_SUPERADMIN = 'superadmin';

    public const ROLE_ADMIN = 'admin';

    public const ROLE_APPROVER_TIER1 = 'approver_tier1';

    public const ROLE_APPROVER_TIER2 = 'approver_tier2';

    public const ROLE_PROCUREMENT = 'procurement';

    public const ROLE_PPIC = 'ppic';

    public const ROLE_ACCOUNTING = 'accounting';

    public const ROLE_MASTER_ITEM_MANAGER = 'master_item_manager';

    public const ROLE_WAREHOUSE = 'warehouse';

    public const ROLE_APPROVER = 'approver';

    public const ROLE_REQUESTER = 'requester';

    public const ROLE_VIEWER = 'viewer';

    public const ROLE_PERMISSIONS = [
        self::ROLE_SUPERADMIN => ['*'],
        self::ROLE_ADMIN => [
            'po.*', 'rn.*', 'bpb.*', 'rm.*', 'return.*',
            'pr_internal.*',
            'master_supplier.*', 'master_item.*', 'master_warehouse.*', 'master_department.*', 'master_finance.*',
            'users.*', 'roles.manage', 'audit.view', 'reports.*', 'inventory.*', 'report.view',
        ],
        self::ROLE_APPROVER_TIER1 => [
            'pr.view', 'pr.approve_1', 'pr.unapprove_1',
            'pr_internal.*',
            'po.view', 'po.approve_1', 'po.unapprove_1',
            'rn.view', 'rn.approve_1', 'rn.unapprove_1',
            'bpb.view', 'bpb.approve_1', 'bpb.unapprove_1',
            'rm.view', 'rm.approve_1', 'rm.unapprove_1',
            'return.view', 'return.approve_1', 'return.unapprove_1',
            'report.view',
        ],
        self::ROLE_APPROVER_TIER2 => [
            'pr.view', 'pr.approve_2', 'pr.unapprove_2',
            'pr_internal.*',
            'po.view', 'po.approve_2', 'po.unapprove_2',
            'rn.view', 'rn.approve_2', 'rn.unapprove_2',
            'bpb.view', 'bpb.approve_2', 'bpb.unapprove_2',
            'rm.view', 'rm.approve_2', 'rm.unapprove_2',
            'return.view', 'return.approve_2', 'return.unapprove_2',
            'report.view',
        ],
        self::ROLE_PROCUREMENT => [
            'pr_internal.*',
            'po.view', 'po.create', 'po.update', 'po.delete',
            'master_item.view', 'master_item.create', 'master_item.update',
            'master_supplier.view', 'report.view',
        ],
        self::ROLE_PPIC => [
            'pr.view', 'pr.create', 'pr.update', 'pr.delete',
            'pr_internal.*',
            'po.view',
            'rm.view', 'rm.create', 'rm.update',
            'master_item.view', 'report.view', 'reports.*',
        ],
        self::ROLE_ACCOUNTING => [
            'pr_internal.*',
            'master_item.view', 'master_item.create', 'master_item.update',
            'master_finance.*', 'report.view', 'reports.*', 'pr.view', 'po.view',
        ],
        self::ROLE_MASTER_ITEM_MANAGER => [
            'pr_internal.*',
            'master_item.*', 'master_supplier.view', 'report.view',
        ],
        self::ROLE_APPROVER => [
            'pr.view', 'pr.approve_1', 'pr.unapprove_1', 'pr.approve_2', 'pr.unapprove_2',
            'pr_internal.*',
            'po.view', 'po.approve_1', 'po.unapprove_1', 'po.approve_2', 'po.unapprove_2',
            'rn.view', 'rn.approve_1', 'rn.unapprove_1', 'rn.approve_2', 'rn.unapprove_2',
            'bpb.view', 'bpb.approve_1', 'bpb.unapprove_1', 'bpb.approve_2', 'bpb.unapprove_2',
            'rm.view', 'rm.approve_1', 'rm.unapprove_1', 'rm.approve_2', 'rm.unapprove_2',
            'report.view',
        ],
        self::ROLE_WAREHOUSE => [
            'pr_internal.*',
            'rn.view', 'rn.create', 'rn.update',
            'bpb.view', 'bpb.create', 'bpb.update',
            'rm.view', 'rm.create', 'rm.update',
            'inventory.view', 'inventory.adjust',
            'report.view',
        ],
        self::ROLE_REQUESTER => [
            'pr_internal.*',
            'rm.view', 'rm.create', 'rm.update',
            'report.view',
        ],
        self::ROLE_VIEWER => [
            'pr_internal.*',
            'po.view', 'rn.view', 'bpb.view', 'rm.view', 'report.view',
        ],
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'status' => 'integer',
            'departments_id' => 'integer',
            'warehouses_id' => 'integer',
            'sidebar_permissions' => 'array',
            'device_lock_enabled' => 'boolean',
            'can_switch_audit_role' => 'boolean',
            'device_bound_at' => 'datetime',
        ];
    }

    public function isDeviceLocked(): bool
    {
        return (bool) ($this->device_lock_enabled ?? false);
    }

    public function canSwitchAuditRole(): bool
    {
        return (bool) ($this->can_switch_audit_role ?? false);
    }

    public function matchesBoundDevice(?string $rawDeviceKey): bool
    {
        if (! $this->isDeviceLocked() || empty($this->bound_device_hash)) {
            return true;
        }

        if ($rawDeviceKey === null || trim($rawDeviceKey) === '') {
            return false;
        }

        return hash_equals((string) $this->bound_device_hash, hash('sha256', trim($rawDeviceKey)));
    }

    /**
     * User's primary department relation.
     */
    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'departments_id');
    }

    /**
     * Optional user-level warehouse override/assignment.
     */
    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouses_id');
    }

    /**
     * Resolve effective warehouse ID assigned directly to the user or inherited from their department.
     */
    public function resolveAssignedWarehouseId(): ?int
    {
        if ($this->warehouses_id !== null) {
            return (int) $this->warehouses_id;
        }

        $dept = $this->relationLoaded('department') ? $this->department : $this->department()->first();

        return $dept && $dept->warehouses_id !== null ? (int) $dept->warehouses_id : null;
    }

    public function resolveAssignedWarehouse(): ?Warehouse
    {
        if ($this->warehouses_id !== null) {
            return $this->relationLoaded('warehouse') ? $this->warehouse : $this->warehouse()->first();
        }

        $dept = $this->relationLoaded('department')
            ? $this->department
            : $this->department()->with('warehouse')->first();

        if (! $dept || $dept->warehouses_id === null) {
            return null;
        }

        return $dept->relationLoaded('warehouse') ? $dept->warehouse : $dept->warehouse()->first();
    }

    /**
     * Direct custom user-specific permission overrides.
     */
    public function directPermissions(): BelongsToMany
    {
        return $this->belongsToMany(
            Permission::class,
            'user_has_permissions',
            'user_id',
            'permission_id'
        )->withPivot('is_granted');
    }

    /**
     * Associated Role model if present in database.
     */
    public function roleModel(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'role', 'name');
    }

    /**
     * Check if user is SuperAdmin.
     */
    public function isSuperAdmin(): bool
    {
        return $this->role === self::ROLE_SUPERADMIN;
    }

    /**
     * Check if user is administrator (superadmin or admin).
     */
    public function isAdmin(): bool
    {
        return in_array($this->role, [self::ROLE_SUPERADMIN, self::ROLE_ADMIN], true);
    }

    /**
     * Check if user has specific role or roles.
     */
    public function hasRole(string|array $roles): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        $roles = is_array($roles) ? $roles : explode(',', $roles);
        $roles = array_map('trim', $roles);

        return in_array($this->role, $roles, true);
    }

    /**
     * Check if user account is currently active.
     */
    public function isActive(): bool
    {
        return (int) $this->status === 1;
    }

    /**
     * Check if user has a specific granular permission.
     */
    /** @var array<string, bool>|null */
    protected ?array $cachedDirectPermissionOverrides = null;

    /** @var array<int, string>|null */
    protected ?array $cachedEffectivePermissionsList = null;

    protected ?string $cachedPermissionForRole = null;

    /** @var array<string, bool> */
    protected array $cachedPermissionResults = [];

    public function clearPermissionCache(): void
    {
        $this->cachedDirectPermissionOverrides = null;
        $this->cachedEffectivePermissionsList = null;
        $this->cachedPermissionForRole = null;
        $this->cachedPermissionResults = [];
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        if (! $this->isActive()) {
            return false;
        }

        if ($this->cachedPermissionForRole !== $this->role) {
            $this->cachedEffectivePermissionsList = null;
            $this->cachedPermissionResults = [];
            $this->cachedPermissionForRole = $this->role;
        }

        if (array_key_exists($permission, $this->cachedPermissionResults)) {
            return $this->cachedPermissionResults[$permission];
        }

        // 1. Check direct user-specific permission override in user_has_permissions (cached per instance)
        try {
            if ($this->cachedDirectPermissionOverrides === null) {
                $directs = $this->relationLoaded('directPermissions')
                    ? $this->getRelation('directPermissions')
                    : $this->directPermissions()->get();
                $overrides = [];
                foreach ($directs as $dp) {
                    $overrides[$dp->name] = (bool) $dp->pivot->is_granted;
                }
                $this->cachedDirectPermissionOverrides = $overrides;
            }

            if (array_key_exists($permission, $this->cachedDirectPermissionOverrides)) {
                return $this->cachedPermissionResults[$permission] = $this->cachedDirectPermissionOverrides[$permission];
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Failed loading direct permission overrides; failing closed for override.', [
                'user_id' => $this->id,
                'permission' => $permission,
                'error' => $e->getMessage(),
            ]);

            return false;
        }

        // 2. Evaluate against cached effective permissions (DB Role + direct grants or static fallback)
        $effective = $this->getAllPermissions();
        if (in_array('*', $effective, true) || in_array($permission, $effective, true)) {
            return $this->cachedPermissionResults[$permission] = true;
        }

        $parts = explode('.', $permission);
        if (count($parts) === 2 && in_array("{$parts[0]}.*", $effective, true)) {
            return $this->cachedPermissionResults[$permission] = true;
        }

        return $this->cachedPermissionResults[$permission] = false;
    }

    /**
     * Get all effective permissions for the user (role + direct overrides), memoized per request lifecycle.
     *
     * @return array<string>
     */
    public function getAllPermissions(): array
    {
        if ($this->isSuperAdmin()) {
            return ['*'];
        }

        if ($this->cachedPermissionForRole === $this->role && $this->cachedEffectivePermissionsList !== null) {
            return $this->cachedEffectivePermissionsList;
        }

        $perms = collect();

        try {
            $roleModel = $this->relationLoaded('roleModel')
                ? $this->getRelation('roleModel')
                : Role::where('name', $this->role)->with('permissions')->first();
            if ($roleModel) {
                $roleModel->loadMissing('permissions');
                if ($roleModel->permissions->contains('name', '*')) {
                    $this->cachedPermissionForRole = $this->role;

                    return $this->cachedEffectivePermissionsList = ['*'];
                }
                $perms = $perms->merge($roleModel->permissions->pluck('name'));
            } else {
                $constantPerms = self::ROLE_PERMISSIONS[$this->role] ?? [];
                if (in_array('*', $constantPerms, true)) {
                    $this->cachedPermissionForRole = $this->role;

                    return $this->cachedEffectivePermissionsList = ['*'];
                }
                $perms = $perms->merge($constantPerms);
            }

            $directs = $this->relationLoaded('directPermissions')
                ? $this->getRelation('directPermissions')
                : $this->directPermissions()->get();
            foreach ($directs as $dp) {
                if ($dp->pivot->is_granted) {
                    $perms->push($dp->name);
                } else {
                    $perms = $perms->reject(fn ($name) => $name === $dp->name);
                }
            }
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Failed to resolve user permissions; failing closed.', [
                'user_id' => $this->id,
                'role' => $this->role,
                'error' => $e->getMessage(),
            ]);

            return [];
        }

        $this->cachedPermissionForRole = $this->role;

        return $this->cachedEffectivePermissionsList = $perms->unique()->values()->all();
    }

    /**
     * Effective permissions accessor for serialized user models.
     */
    public function getEffectivePermissionsAttribute(): array
    {
        return $this->getAllPermissions();
    }
}
