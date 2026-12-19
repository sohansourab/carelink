import { Link } from "react-router-dom";
import "./LandingPage.css";

const FEATURES = [
  {
    icon: "🔐",
    title: "Role-Based Access",
    description:
      "Owners manage parents, tasks, and helper assignments. Helpers only see the parents assigned to them.",
  },
  {
    icon: "🗂️",
    title: "Lazy Missed-Task Bucketing",
    description:
      "Overdue tasks automatically move into a Missed bucket, so nothing slips through the cracks.",
  },
  {
    icon: "🔁",
    title: "Safe Daily Repeating Tasks",
    description:
      "Daily medicines roll forward to the next day only after they are completed, without duplicate completions.",
  },
  {
    icon: "📝",
    title: "Shared Care Notes",
    description:
      "Owners and helpers share a running timeline of care notes and task updates in one place.",
  },
];

const DEMO_BUCKETS = [
  {
    key: "missed",
    label: "Missed",
    tasks: [
      {
        title: "Evening blood pressure medicine",
        type: "medicine",
        meta: "Due yesterday, 6:00 PM",
      },
    ],
  },
  {
    key: "upcoming",
    label: "Upcoming",
    tasks: [
      {
        title: "Morning heart medicine",
        type: "medicine",
        meta: "Due tomorrow, 8:00 AM",
        repeat: true,
      },
    ],
  },
  {
    key: "completed",
    label: "Completed",
    tasks: [
      {
        title: "Cardiology follow-up",
        type: "doctor",
        meta: "Completed by Helper · Note: Dr. Patel confirmed the results look good.",
      },
    ],
  },
];

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-brand" aria-label="CareLink home">
            <span className="landing-brand-mark" aria-hidden="true">
              +
            </span>
            <span className="landing-brand-name">CareLink</span>
          </Link>

          <nav className="landing-nav-actions" aria-label="Account access">
            <Link to="/login" className="btn btn-secondary landing-btn-small">
              Sign In
            </Link>
            <Link to="/login" className="btn landing-btn-small">
              Open App
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy">
              <span className="landing-eyebrow">Care coordination made simple</span>
              <h1 className="landing-hero-title">
                Keep every care task on track, together.
              </h1>
              <p className="landing-hero-subtitle">
                CareLink helps families and helpers share schedules, medicines,
                doctor visits, and daily notes — with clear buckets for what&apos;s
                missed, upcoming, and completed.
              </p>

              <div className="landing-hero-actions">
                <Link to="/login" className="btn landing-btn-large">
                  Get Started
                </Link>
                <a href="#demo-credentials" className="btn btn-secondary landing-btn-large">
                  View Demo Credentials
                </a>
              </div>

              <ul className="landing-hero-points">
                <li>No setup fees or extra tools</li>
                <li>Built for owners and helpers</li>
                <li>Clear daily overview</li>
              </ul>
            </div>

            <div className="landing-preview" aria-label="CareLink dashboard preview">
              <div className="landing-preview-header">
                <div>
                  <p className="landing-preview-label">Caring for</p>
                  <h2>Margaret Carter</h2>
                  <p className="muted small">Age 78 · Helper dashboard preview</p>
                </div>
                <span className="badge badge-helper">Helper</span>
              </div>

              <div className="landing-preview-buckets">
                {DEMO_BUCKETS.map((bucket) => (
                  <div
                    key={bucket.key}
                    className={`landing-preview-bucket landing-preview-bucket-${bucket.key}`}
                  >
                    <div className="landing-preview-bucket-title">
                      <span>{bucket.label}</span>
                      <span className="bucket-count">{bucket.tasks.length}</span>
                    </div>
                    {bucket.tasks.map((task) => (
                      <div key={task.title} className="landing-preview-task">
                        <div className="landing-preview-task-top">
                          <strong>{task.title}</strong>
                          <span className={`badge badge-${task.type}`}>{task.type}</span>
                        </div>
                        <p className="task-meta">{task.meta}</p>
                        {task.repeat && (
                          <p className="task-meta repeat-indicator">Repeat daily</p>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="landing-preview-note">
                <p className="landing-preview-note-label">Sample helper care note</p>
                <p className="landing-preview-note-body">
                  &ldquo;Walked with Margaret after lunch today &mdash; she seemed
                  cheerful and steady.&rdquo;
                </p>
                <p className="landing-preview-note-meta">
                  <span className="badge badge-helper">Helper</span>
                  Helper · Today
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-container">
            <div className="landing-section-heading">
              <span className="landing-eyebrow">Everything in one place</span>
              <h2>Purpose-built for shared caregiving</h2>
              <p className="muted">
                Simple, focused tools that keep owners and helpers aligned on the
                same daily plan.
              </p>
            </div>

            <div className="landing-feature-grid">
              {FEATURES.map((feature) => (
                <article key={feature.title} className="card landing-feature-card">
                  <span className="landing-feature-icon" aria-hidden="true">
                    {feature.icon}
                  </span>
                  <h3>{feature.title}</h3>
                  <p className="muted small">{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section-alt" id="roles">
          <div className="landing-container">
            <div className="landing-section-heading">
              <span className="landing-eyebrow">Two roles, one shared view</span>
              <h2>Owner vs. Helper</h2>
              <p className="muted">
                Everyone gets the right level of access without getting in each
                other&apos;s way.
              </p>
            </div>

            <div className="landing-role-grid">
              <article className="card landing-role-card landing-role-owner">
                <div className="landing-role-header">
                  <div>
                    <h3>Owner</h3>
                    <p className="muted small">Family member managing care</p>
                  </div>
                  <span className="badge badge-owner">Owner</span>
                </div>
                <ul className="landing-role-list">
                  <li>Create parent profiles with emergency contacts</li>
                  <li>Add and assign tasks to helpers</li>
                  <li>Invite helpers by email</li>
                  <li>See every task bucket and care note</li>
                </ul>
              </article>

              <article className="card landing-role-card landing-role-helper">
                <div className="landing-role-header">
                  <div>
                    <h3>Helper</h3>
                    <p className="muted small">Caregiver supporting day-to-day care</p>
                  </div>
                  <span className="badge badge-helper">Helper</span>
                </div>
                <ul className="landing-role-list">
                  <li>See only parents assigned to them</li>
                  <li>Complete tasks with optional notes</li>
                  <li>View missed, upcoming, and completed buckets</li>
                  <li>Share updates in the care notes timeline</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-section" id="demo-credentials">
          <div className="landing-container">
            <div className="landing-demo-banner">
              <div className="landing-demo-copy">
                <span className="landing-eyebrow landing-eyebrow-light">
                  Try the demo
                </span>
                <h2>Explore CareLink with seeded data</h2>
                <p>
                  Sign in as the owner or helper to see Margaret Carter&apos;s
                  shared care dashboard in action.
                </p>
              </div>

              <div className="landing-demo-credentials">
                <div className="landing-demo-credential">
                  <span className="landing-demo-credential-role">Owner</span>
                  <code>owner@carelink.dev</code>
                </div>
                <div className="landing-demo-credential">
                  <span className="landing-demo-credential-role">Helper</span>
                  <code>helper@carelink.dev</code>
                </div>
                <div className="landing-demo-credential">
                  <span className="landing-demo-credential-role">Password</span>
                  <code>password123</code>
                </div>
                <Link to="/login" className="btn landing-btn-light">
                  Go to Login
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <span className="landing-brand-name">CareLink</span>
          <span className="muted small">
            Simple care coordination for families and helpers.
          </span>
        </div>
      </footer>
    </div>
  );
}
