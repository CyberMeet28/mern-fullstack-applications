import { Link, useNavigate } from "react-router-dom";
import { Layers, LogOut, ArrowRight, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { EXISTING_TASKS, NEW_TASKS } from "../data/tasksCatalog";
import "../styles/home.css";

function TaskCard({ task, variant, index }) {
    const Icon = task.icon;

    return (
        <Link
            to={task.route}
            className={`task-card task-card-${variant} ui-stagger-item`}
            style={{ "--stagger-index": index }}
        >
            <div className="task-card-top">
                <span className="task-card-icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={1.85} />
                </span>
                <span className="task-card-num">
                    {task.pdfTask ? `${task.number} · ${task.pdfTask}` : `Task ${task.number}`}
                </span>
            </div>

            <div className="task-card-body">
                <h3 className="task-card-title">{task.title}</h3>
                <p className="task-card-desc">{task.description}</p>
            </div>

            <div className="task-card-footer">
                <span className="task-card-topic">{task.topic}</span>
                <span className="task-card-cta">
                    <span>Open</span>
                    <ArrowRight size={15} strokeWidth={2} className="task-card-cta-arrow" aria-hidden="true" />
                </span>
            </div>
        </Link>
    );
}

function MainHome() {
    const { user, logout } = useAuth();
    const { showToast } = useToast();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        showToast("Signed out successfully", "info");
        navigate("/login");
    };

    return (
        <div className="ui-shell">
            <header className="home-header">
                <div className="home-header-inner">
                    <div className="home-brand">
                        <span className="home-brand-icon" aria-hidden="true">
                            <Layers size={20} strokeWidth={1.9} />
                        </span>
                        <div>
                            <span className="home-brand-title">MERN Practical Hub</span>
                            <span className="home-brand-sub">Application Directory</span>
                        </div>
                    </div>

                    <div className="home-user-bar">
                        {user && (
                            <div className="home-user-meta">
                                <span className="ui-user-avatar-chip" aria-hidden="true">
                                    {user.role === "admin" ? (
                                        <ShieldCheck size={17} strokeWidth={2} />
                                    ) : (
                                        <UserIcon size={17} strokeWidth={2} />
                                    )}
                                </span>
                                <div className="home-user-text">
                                    <span className="home-user-name">{user.name}</span>
                                    <span className="home-user-email">{user.email}</span>
                                </div>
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

            <main className="home-main">
                <section className="home-hero ui-page-enter">
                    <div>
                        <p className="home-hero-kicker">Central Task Directory</p>
                        <h1 className="home-hero-title">15 Full-Stack Practical Modules</h1>
                        <p className="home-hero-desc">
                            Select any module below to open its dedicated workspace. Each task operates independently with a Back to Home button to return here.
                        </p>
                    </div>
                    <div className="home-hero-index-note">
                        01–05 Existing · 06–15 New
                    </div>
                </section>

                <section className="home-section" aria-labelledby="section-existing-heading">
                    <div className="home-section-header">
                        <h2 id="section-existing-heading" className="home-section-title">
                            <span>Existing Tasks</span>
                            <span className="home-section-count">5 Tasks</span>
                        </h2>
                        <p className="home-section-caption">
                            Core MERN modules preserved from the initial project.
                        </p>
                    </div>

                    <div className="home-existing-grid">
                        {EXISTING_TASKS.map((task, idx) => (
                            <TaskCard
                                key={task.number}
                                task={task}
                                variant="existing"
                                index={idx}
                            />
                        ))}
                    </div>
                </section>

                <section className="home-section" aria-labelledby="section-new-heading">
                    <div className="home-section-header">
                        <h2 id="section-new-heading" className="home-section-title">
                            <span>New Tasks</span>
                            <span className="home-section-count">10 Tasks</span>
                        </h2>
                        <p className="home-section-caption">
                            Extended practical modules covering hooks, validation, uploads, roles, sockets, and server logic.
                        </p>
                    </div>

                    <div className="home-new-grid">
                        {NEW_TASKS.map((task, idx) => (
                            <TaskCard
                                key={task.number}
                                task={task}
                                variant="new"
                                index={idx + EXISTING_TASKS.length}
                            />
                        ))}
                    </div>
                </section>
            </main>
        </div>
    );
}

export default MainHome;
