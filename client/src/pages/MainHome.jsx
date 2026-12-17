import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layers, LogOut, ArrowRight, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { EXISTING_TASKS, NEW_TASKS, ADVANCED_TASKS } from "../data/tasksCatalog";
import "../styles/home.css";

function TaskCard({ task, variant, index }) {
    const Icon = task.icon;
    const [tiltStyle, setTiltStyle] = useState({});

    const handleMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = ((0.5 - py) * 14).toFixed(2);
        const ry = ((px - 0.5) * 16).toFixed(2);

        setTiltStyle({
            "--rx": `${rx}deg`,
            "--ry": `${ry}deg`,
            "--mx": `${(px * 100).toFixed(1)}%`,
            "--my": `${(py * 100).toFixed(1)}%`
        });
    };

    const handleMouseLeave = () => {
        setTiltStyle({
            "--rx": "0deg",
            "--ry": "0deg"
        });
    };

    return (
        <Link
            to={task.route}
            className={`task-card task-card-${variant} task-card-3d`}
            style={{
                "--stagger-index": index,
                ...tiltStyle
            }}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
        >
            <div className="task-card-spotlight" aria-hidden="true" />

            <div className="task-card-top">
                <span className="task-card-icon" aria-hidden="true">
                    <Icon size={20} strokeWidth={1.9} />
                </span>
                <span className="task-card-num">
                    {task.pdfTask ? task.pdfTask : `Task ${task.number}`}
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

    const [activeFilter, setActiveFilter] = useState("all");
    const [heroTilt, setHeroTilt] = useState({ x: 0, y: 0 });

    const handleLogout = () => {
        logout();
        showToast("Signed out", "info");
        navigate("/login");
    };

    const handleHeroMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        setHeroTilt({
            x: Number((-py * 16).toFixed(2)),
            y: Number((px * 20).toFixed(2))
        });
    };

    const resetHeroTilt = () => {
        setHeroTilt({ x: 0, y: 0 });
    };

    const showExisting = activeFilter === "all" || activeFilter === "core";
    const showNew = activeFilter === "all" || activeFilter === "pdf";

    return (
        <div className="ui-shell home-shell-bg">
            <header className="home-header">
                <div className="home-header-inner">
                    <div className="home-brand">
                        <span className="home-brand-icon" aria-hidden="true">
                            <Layers size={20} strokeWidth={2} />
                        </span>
                        <span className="home-brand-title">MERN App</span>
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
                <section
                    className="home-hero-3d"
                    onMouseMove={handleHeroMove}
                    onMouseLeave={resetHeroTilt}
                >
                    <div className="home-hero-orb home-hero-orb-1" aria-hidden="true" />
                    <div className="home-hero-orb home-hero-orb-2" aria-hidden="true" />
                    <div className="home-hero-grid-floor" aria-hidden="true" />

                    <div className="home-hero-content">
                        <h1 className="home-hero-title">MERN Stack Tasks</h1>

                        <div className="home-filter-tabs" role="tablist" aria-label="Task filter">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeFilter === "all"}
                                className={`home-filter-tab${activeFilter === "all" ? " is-active" : ""}`}
                                onClick={() => setActiveFilter("all")}
                            >
                                All
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeFilter === "core"}
                                className={`home-filter-tab${activeFilter === "core" ? " is-active" : ""}`}
                                onClick={() => setActiveFilter("core")}
                            >
                                Existing Tasks
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeFilter === "pdf"}
                                className={`home-filter-tab${activeFilter === "pdf" ? " is-active" : ""}`}
                                onClick={() => setActiveFilter("pdf")}
                            >
                                PDF Tasks
                            </button>
                        </div>
                    </div>

                    <div className="home-3d-scene" aria-hidden="true">
                        <div
                            className="home-3d-rig"
                            style={{
                                transform: `rotateX(${heroTilt.x}deg) rotateY(${heroTilt.y}deg)`
                            }}
                        >
                            <div className="home-3d-ring" />
                            <div className="home-3d-cube">
                                <div className="home-3d-face home-3d-front">M</div>
                                <div className="home-3d-face home-3d-back">E</div>
                                <div className="home-3d-face home-3d-right">R</div>
                                <div className="home-3d-face home-3d-left">N</div>
                                <div className="home-3d-face home-3d-top">JS</div>
                                <div className="home-3d-face home-3d-bottom">DB</div>
                            </div>
                        </div>
                    </div>
                </section>

                {showExisting && (
                    <section className="home-section" aria-labelledby="section-existing-heading">
                        <div className="home-section-header">
                            <h2 id="section-existing-heading" className="home-section-title">
                                <span>Existing Tasks</span>
                                <span className="home-section-count">{EXISTING_TASKS.length}</span>
                            </h2>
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
                )}

                {showNew && (
                    <section className="home-section" aria-labelledby="section-new-heading">
                        <div className="home-section-header">
                            <h2 id="section-new-heading" className="home-section-title">
                                <span>New Tasks</span>
                                <span className="home-section-count">{NEW_TASKS.length}</span>
                            </h2>
                        </div>

                        <div className="home-new-grid">
                            {NEW_TASKS.map((task, idx) => (
                                <TaskCard
                                    key={task.pdfTask}
                                    task={task}
                                    variant="new"
                                    index={idx + (showExisting ? EXISTING_TASKS.length : 0)}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {activeFilter === "all" && ADVANCED_TASKS.length > 0 && (
                    <section className="home-section" aria-labelledby="section-advanced-heading">
                        <div className="home-section-header">
                            <h2 id="section-advanced-heading" className="home-section-title">
                                <span>Advanced MERN Practicals</span>
                                <span className="home-section-count">{ADVANCED_TASKS.length}</span>
                            </h2>
                        </div>

                        <div className="home-new-grid">
                            {ADVANCED_TASKS.map((task, idx) => (
                                <TaskCard
                                    key={task.number}
                                    task={task}
                                    variant="new"
                                    index={idx + EXISTING_TASKS.length + NEW_TASKS.length}
                                />
                            ))}
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}

export default MainHome;
