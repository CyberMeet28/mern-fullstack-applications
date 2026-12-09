import { Link, NavLink, useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

function TaskLayout({
    taskNumber,
    title,
    subtitle,
    navItems = [],
    children
}) {
    const { user, logout } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        showToast("Signed out successfully", "info");
        navigate("/login");
    };

    return (
        <div className="ui-shell ui-task-shell">
            <header className="ui-topbar">
                <div className="ui-topbar-inner">
                    <div className="ui-topbar-left">
                        <Link to="/" className="ui-back-home-btn">
                            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
                            <span>Back to Home</span>
                        </Link>

                        <div className="ui-topbar-divider" aria-hidden="true" />

                        <div className="ui-topbar-title-group">
                            {taskNumber && (
                                <span className="ui-task-code">Task {taskNumber}</span>
                            )}
                            <span className="ui-topbar-title">{title}</span>
                        </div>
                    </div>

                    <div className="ui-topbar-right">
                        {navItems.length > 0 && (
                            <nav className="ui-task-subnav" aria-label={`${title} navigation`}>
                                {navItems.map(item => (
                                    <NavLink
                                        key={item.to}
                                        to={item.to}
                                        end={item.end}
                                        className={({ isActive }) =>
                                            `ui-subnav-link${isActive ? " is-active" : ""}`
                                        }
                                    >
                                        {item.label}
                                    </NavLink>
                                ))}
                            </nav>
                        )}

                        {user && (
                            <div className="ui-user-pill">
                                <span className="ui-user-avatar-chip" aria-hidden="true">
                                    {user.role === "admin" ? (
                                        <ShieldCheck size={14} strokeWidth={2} />
                                    ) : (
                                        <UserIcon size={14} strokeWidth={2} />
                                    )}
                                </span>
                                <span className="ui-user-name">{user.name}</span>
                                {user.role === "admin" && (
                                    <span className="ui-role-tag">Admin</span>
                                )}
                            </div>
                        )}

                        <button
                            type="button"
                            className="ui-logout-btn"
                            onClick={handleLogout}
                        >
                            <LogOut size={15} strokeWidth={2} aria-hidden="true" />
                            <span>Logout</span>
                        </button>
                    </div>
                </div>
            </header>

            <main className="ui-task-main ui-page-enter">
                <div className="ui-task-container">
                    {subtitle && (
                        <div className="ui-task-intro">
                            <h1 className="ui-task-h1">{title}</h1>
                            <p className="ui-task-subtitle">{subtitle}</p>
                        </div>
                    )}
                    {children}
                </div>
            </main>
        </div>
    );
}

export default TaskLayout;
