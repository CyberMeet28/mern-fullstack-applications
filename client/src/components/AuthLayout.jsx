import { useState } from "react";
import { Link } from "react-router-dom";
import { Layers } from "lucide-react";

function AuthLayout({ mode, children }) {
    const isLogin = mode === "login";
    const [tilt, setTilt] = useState({ x: 0, y: 0 });

    const handleSceneMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        setTilt({
            x: Number((-py * 18).toFixed(2)),
            y: Number((px * 22).toFixed(2))
        });
    };

    const resetSceneTilt = () => {
        setTilt({ x: 0, y: 0 });
    };

    return (
        <div className="ui-shell auth-split">
            <aside
                className="auth-showcase"
                aria-label="MERN visual"
                onMouseMove={handleSceneMove}
                onMouseLeave={resetSceneTilt}
            >
                <div className="auth-orb auth-orb-1" aria-hidden="true" />
                <div className="auth-orb auth-orb-2" aria-hidden="true" />
                <div className="auth-orb auth-orb-3" aria-hidden="true" />
                <div className="auth-grid-bg" aria-hidden="true" />

                <div className="auth-brand">
                    <span className="auth-brand-mark" aria-hidden="true">
                        <Layers size={20} strokeWidth={2} />
                    </span>
                    <span className="auth-brand-name">MERN App</span>
                </div>

                <div className="auth-3d-stage">
                    <div
                        className="auth-3d-rig"
                        style={{
                            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`
                        }}
                    >
                        <div className="auth-orbit-ring auth-orbit-ring-outer" aria-hidden="true" />
                        <div className="auth-orbit-ring auth-orbit-ring-inner" aria-hidden="true" />

                        <div className="auth-cube" aria-hidden="true">
                            <div className="auth-cube-face auth-cube-front">M</div>
                            <div className="auth-cube-face auth-cube-back">E</div>
                            <div className="auth-cube-face auth-cube-right">R</div>
                            <div className="auth-cube-face auth-cube-left">N</div>
                            <div className="auth-cube-face auth-cube-top">API</div>
                            <div className="auth-cube-face auth-cube-bottom">DB</div>
                        </div>

                        <div className="auth-float-chip auth-chip-m">MongoDB</div>
                        <div className="auth-float-chip auth-chip-e">Express</div>
                        <div className="auth-float-chip auth-chip-r">React</div>
                        <div className="auth-float-chip auth-chip-n">Node.js</div>
                    </div>

                    <h1 className="auth-showcase-title">MERN Stack Apps</h1>
                </div>

                <div className="auth-showcase-footer">
                    <span>MongoDB</span>
                    <span>Express</span>
                    <span>React</span>
                    <span>Node.js</span>
                </div>
            </aside>

            <main className="auth-form-side">
                <section className="auth-card" aria-label={isLogin ? "Login form" : "Register form"}>
                    <nav className="auth-mode-tabs" aria-label="Authentication mode">
                        <Link
                            to="/login"
                            className={`auth-mode-tab${isLogin ? " is-active" : ""}`}
                            aria-current={isLogin ? "page" : undefined}
                        >
                            Login
                        </Link>
                        <Link
                            to="/register"
                            className={`auth-mode-tab${!isLogin ? " is-active" : ""}`}
                            aria-current={!isLogin ? "page" : undefined}
                        >
                            Register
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
