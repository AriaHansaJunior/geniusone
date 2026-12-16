import { useState, useRef, useEffect } from "react";
import { Icon } from "../ui/Icon";
import { useAuthPermission } from "../../context/AuthPermissionContext";
import { fetchSystemContextApi } from "../../data/masterApi";

interface HeaderProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigateSettings?: () => void;
  onNavigateProfile?: () => void;
  onNavigateAdmin?: () => void;
  onNavigateAudit?: () => void;
  onLogoutRequest?: () => void;
  onToggleMobileSidebar?: () => void;
  companyName?: string;
}

export function Header({
  collapsed = false,
  onToggleCollapse,
  onNavigateSettings,
  onNavigateProfile,
  onLogoutRequest,
  onToggleMobileSidebar,
  companyName: propCompanyName,
}: HeaderProps) {
  const { currentUser, roles, switchAuditRole } = useAuthPermission();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [companyName, setCompanyName] = useState<string>(propCompanyName || "");
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [switchingRoleCode, setSwitchingRoleCode] = useState<string | null>(null);
  const [roleSwitchError, setRoleSwitchError] = useState<string | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const auditRoleOptions = currentUser?.available_audit_roles?.length
    ? currentUser.available_audit_roles
    : roles.map((r) => ({ code: r.code, label: r.name }));

  const handleAuditRoleSwitch = async (roleCode: string) => {
    if (!currentUser?.can_switch_audit_role || switchingRoleCode || roleCode === currentUser.role) {
      return;
    }
    setRoleSwitchError(null);
    setSwitchingRoleCode(roleCode);
    try {
      await switchAuditRole(roleCode);
      setIsDropdownOpen(false);
    } catch (err) {
      setRoleSwitchError(err instanceof Error ? err.message : "Failed to switch role.");
    } finally {
      setSwitchingRoleCode(null);
    }
  };

  useEffect(() => {
    setAvatarLoadError(false);
  }, [currentUser?.photo]);

  useEffect(() => {
    if (propCompanyName) {
      setCompanyName(propCompanyName);
      return;
    }
    let active = true;
    fetchSystemContextApi()
      .then((ctx) => {
        const name = ctx?.settings?.company_name || ctx?.settings?.company_short_name;
        if (active && name) setCompanyName(String(name));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propCompanyName]);

  const initials = currentUser?.name
    ? currentUser.name
        .split(" ")
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "US";

  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isDropdownOpen]);

  const handleOpenSettings = () => {
    setIsDropdownOpen(false);
    if (onNavigateSettings) {
      onNavigateSettings();
    } else {
      onNavigateProfile?.();
    }
  };

  const handleLogout = () => {
    setIsDropdownOpen(false);
    onLogoutRequest?.();
  };

  // Synchronize CSS animation start phase with system epoch time
  // so page navigation or full page reloads seamlessly maintain the continuous flowing gradient
  const [flowPhase1] = useState(() => {
    const cycle = 20; // 20-second primary dynamic stream
    const sec = (Date.now() / 1000) % cycle;
    return -Number(sec.toFixed(3));
  });

  const [flowPhase2] = useState(() => {
    const cycle = 15; // 15-second secondary dynamic sheen stream
    const sec = (Date.now() / 1000) % cycle;
    return -Number(sec.toFixed(3));
  });

  const [flowEdgePhase] = useState(() => {
    const cycle = 12; // 12-second luminous edge stream
    const sec = (Date.now() / 1000) % cycle;
    return -Number(sec.toFixed(3));
  });

  return (
    <header className="topbar">
      {/* Dynamic Ambient Infinite Stream Layer (Seamless Zero-Cut Flow) */}
      <div
        className="topbar__ambient"
        aria-hidden="true"
        style={
          {
            "--flow-phase-1": `${flowPhase1}s`,
            "--flow-phase-2": `${flowPhase2}s`,
            "--flow-edge-phase": `${flowEdgePhase}s`,
          } as React.CSSProperties
        }
      >
        {/* Primary Aurora Stream (Continuous dual-track translateX 0 -> -50%) */}
        <div className="topbar__stream topbar__stream--primary">
          <div className="topbar__stream-track topbar__stream-track--slow">
            <div className="topbar__stream-segment" />
            <div className="topbar__stream-segment" />
          </div>
        </div>

        {/* Secondary Gentle Sheen (Continuous counter stream translateX -50% -> 0) */}
        <div className="topbar__stream topbar__stream--secondary">
          <div className="topbar__stream-track topbar__stream-track--medium">
            <div className="topbar__stream-segment topbar__stream-segment--secondary" />
            <div className="topbar__stream-segment topbar__stream-segment--secondary" />
          </div>
        </div>

        {/* High-Clarity Frosted Glass Veil */}
        <div className="topbar__glass" />

        {/* Delicate Luminous Bottom Border Edge */}
        <div className="topbar__edge">
          <div className="topbar__edge-track">
            <div className="topbar__edge-segment" />
            <div className="topbar__edge-segment" />
          </div>
        </div>
      </div>

      {/* Mobile Drawer Hamburger Button */}
      {onToggleMobileSidebar && (
        <button
          type="button"
          className="topbar__mobile-toggle"
          onClick={onToggleMobileSidebar}
          aria-label="Open navigation menu"
          title="Open navigation menu"
        >
          <span className="topbar__hamburger-bar" />
          <span className="topbar__hamburger-bar" />
          <span className="topbar__hamburger-bar" />
        </button>
      )}

      <div className={`brand ${collapsed ? "brand--collapsed" : ""}`}>
        <div
          className="brand__mark"
          onClick={collapsed ? onToggleCollapse : undefined}
          onKeyDown={
            collapsed
              ? (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onToggleCollapse?.();
                  }
                }
              : undefined
          }
          title={collapsed ? "Expand sidebar" : undefined}
          aria-label={collapsed ? "Expand sidebar" : undefined}
          role={collapsed ? "button" : undefined}
          tabIndex={collapsed ? 0 : undefined}
        >
          <img src="/kwt-logo.png" alt="PT. Karabha Wiratama" className="brand__logo-img" />
        </div>

        {!collapsed && (
          <div className="brand__text">
            <strong>GENIUSONE</strong>
            <span>Enterprise Operations</span>
          </div>
        )}

        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            className="brand__toggle"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <Icon name="bookOpen" size={15} />
          </button>
        )}
      </div>

      <div className="topbar__context">
        <span>{companyName || "GENIUSONE"}</span>
      </div>

      <div className="topbar__actions">
        <div
          ref={userMenuRef}
          className={`user ${isDropdownOpen ? "user--active" : ""}`}
          onClick={() => setIsDropdownOpen((prev) => !prev)}
          role="button"
          tabIndex={0}
          aria-haspopup="true"
          aria-expanded={isDropdownOpen}
          aria-label="User profile menu"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsDropdownOpen((prev) => !prev);
            }
          }}
        >
          {currentUser?.photo && !avatarLoadError ? (
            <img
              src={currentUser.photo}
              alt={currentUser.name || "User"}
              className="user__avatar-img"
              onError={() => setAvatarLoadError(true)}
            />
          ) : (
            <span>{initials}</span>
          )}
          <div>
            <strong>{currentUser?.name || "—"}</strong>
            <small>{currentUser?.role || "—"}</small>
          </div>
          <Icon
            name="chevronDown"
            size={12}
            className={`user__chevron ${isDropdownOpen ? "user__chevron--open" : ""}`}
          />

          {/* User Profile Dropdown Menu */}
          {isDropdownOpen && (
            <div
              className="user-dropdown"
              onClick={(e) => e.stopPropagation()}
              role="menu"
              aria-label="User options"
            >
              <div className="user-dropdown__header">
                <div className="user-dropdown__avatar">
                  {currentUser?.photo && !avatarLoadError ? (
                    <img
                      src={currentUser.photo}
                      alt={currentUser.name || "User"}
                      className="user-dropdown__avatar-img"
                      onError={() => setAvatarLoadError(true)}
                    />
                  ) : (
                    initials
                  )}
                </div>
                <div className="user-dropdown__info">
                  <strong>{currentUser?.name || "—"}</strong>
                  <span className="user-dropdown__role">{currentUser?.role || "—"}</span>
                  <span className="user-dropdown__email">{currentUser?.email || "—"}</span>
                </div>
              </div>

              <div className="user-dropdown__divider" />

              <div className="user-dropdown__menu">
                {currentUser?.can_switch_audit_role && auditRoleOptions.length > 0 && (
                  <>
                    <div className="user-dropdown__audit-section">
                      <span className="user-dropdown__audit-label">
                        {switchingRoleCode ? "Switching audit role..." : "Switch Audit Role"}
                      </span>
                      {roleSwitchError && (
                        <span className="user-dropdown__audit-error">{roleSwitchError}</span>
                      )}
                      <div className="user-dropdown__audit-roles">
                        {auditRoleOptions.map((roleOpt) => {
                          const isCurrent = currentUser.role === roleOpt.code;
                          return (
                            <button
                              key={roleOpt.code}
                              type="button"
                              disabled={Boolean(switchingRoleCode)}
                              className={`user-dropdown__role-chip ${
                                isCurrent ? "user-dropdown__role-chip--active" : ""
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleAuditRoleSwitch(roleOpt.code);
                              }}
                              role="menuitem"
                            >
                              {roleOpt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="user-dropdown__divider" />
                  </>
                )}

                <button
                  type="button"
                  className="user-dropdown__item"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenSettings();
                  }}
                  role="menuitem"
                >
                  <Icon name="settings" size={15} />
                  <span>Settings</span>
                </button>

                <div className="user-dropdown__divider" />

                <button
                  type="button"
                  className="user-dropdown__item user-dropdown__item--danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLogout();
                  }}
                  role="menuitem"
                >
                  <Icon name="logOut" size={15} />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
