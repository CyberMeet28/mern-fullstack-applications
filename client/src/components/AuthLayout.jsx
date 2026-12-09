import { Link } from "react-router-dom";
import { Layers, ShieldCheck, Database, Radio } from "lucide-react";

function AuthLayout({ mode, children }) {
    const isLogin = mode === "login";

    return (
        <div className="ui-shell auth-split">
            <aside className="auth-showcase" aria-label="Application overview">
                <div className="auth-showcase-accent-bar" aria-hidden="true" />
                <div className="auth-grid-bg" aria-hidden="true" />

                <div className="auth-brand">
                    <span className="auth-brand-mark" aria-hidden="true">
                        <Layers size={20} strokeWidth={1.9} />
                    </span>
                    <div>
                        <span className="auth-brand-name">MERN Practical Hub</span>
                        <span className="auth-brand-tag">15 Fullstack Modules</span>
                    </div>
                </div>

                <div className="auth-showcase-body">
                    <p className="auth-eyebrow">MongoDB · Express · React · Node</p>
                    <h1 className="auth-showcase-title">
                        Practical MERN architecture, organized in one workspace.
                    </h1>
                    <p className="auth-showcase-copy">
                        Sign in to access all five foundational apps alongside ten full-stack modules covering custom hooks, validation, uploads, roles, real-time sockets, and server-side scoring.
                    </p>

                    <ul className="auth-capabilities">
                        <li className="auth-capability-item">
                            <ShieldCheck size={18} className="auth-capability-icon" aria-hidden="true" />
                            <div>
                                <span className="auth-capability-title">JWT & Role-Based Security</span>
                                <span className="auth-capability-desc">Protected endpoints with bcrypt password hashing and admin guards.</span>
                            </div>
                        </li>
                        <li className="auth-capability-item">
                            <Database size={18} className="auth-capability-icon" aria-hidden="true" />
                            <div>
                                <span className="auth-capability-title">Mongoose Models & Aggregation</span>
                                <span className="auth-capability-desc">Schema validation, populate relations, pagination, and pipelines.</span>
                            </div>
                        </li>
                        <li className="auth-capability-item">
                            <Radio size={18} className="auth-capability-icon" aria-hidden="true" />
                            <div>
                                <span className="auth-capability-title">Live Updates & Uploads</span>
                                <span className="auth-capability-desc">Real-time Socket.IO messaging and Multer image storage.</span>
                            </div>
                        </li>
                    </ul>
                </div>

                <div className="auth-showcase-footer">
                    <span>Single-directory task navigation</span>
                    <span>REST API + Socket.IO</span>
                </div>
            </aside>

            <main className="auth-form-side">
                <section className="auth-card" aria-label={isLogin ? "Sign in form" : "Create account form"}>
                    <nav className="auth-mode-tabs" aria-label="Authentication mode">
                        <Link
                            to="/login"
                            className={`auth-mode-tab${isLogin ? " is-active" : ""}`}
                            aria-current={isLogin ? "page" : undefined}
                        >
                            Sign In
                        </Link>
                        <Link
                            to="/register"
                            className={`auth-mode-tab${!isLogin ? " is-active" : ""}`}
                            aria-current={!isLogin ? "page" : undefined}
                        >
                            Create Account
                        </Link>
                    </nav>

                    <div key={mode} className="auth-panel-enter">
                        {children}
                    </div>
                </section>
            </main>
        </div>
    );
}

export default AuthLayout;
