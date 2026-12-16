import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { X } from "lucide-react";

import heroCarerChildImg from "@/assets/landing/hero-carer-child.webp";
import recruitConversationImg from "@/assets/landing/recruit-conversation.webp";
import courseSkillsToFosterImg from "@/assets/landing/course-skills-to-foster.webp";
import courseSafeguardingImg from "@/assets/landing/course-safeguarding.webp";
import courseTraumaInformedImg from "@/assets/landing/course-trauma-informed.webp";
import supportBrighterFuturesImg from "@/assets/landing/support-brighter-futures.webp";

import "./LandingPage.css";

const INFO_MODALS = {
  "recruitment-jobs": {
    title: "Recruitment for Candidates",
    badge: "Social Work England Registered",
    description:
      "Fostering and children's social care recruitment for Social Work England registered professionals is coming soon to AAF CareConnect.",
    details:
      "Already enrolled with a partner agency? Sign in using your Learner or Foster Carer portal to view your assigned courses and compliance records.",
    primaryCta: { label: "Go to Learner Login", to: "/login/learner" },
  },
  "recruitment-employers": {
    title: "Recruitment for Agencies",
    badge: "Partner Agencies",
    description:
      "Partner fostering agencies will soon be able to publish vacancies and connect directly with qualified social workers via AAF CareConnect.",
    details:
      "Organisation administrators can sign in now to manage learners, staff compliance, and course assignments.",
    primaryCta: { label: "Login as Organisation", to: "/login/organisation" },
  },
  support: {
    title: "Support & Helpdesk",
    badge: "AAF CareConnect Support",
    description:
      "Need assistance accessing your portal, resetting your password, or checking training certificates?",
    details:
      "Contact your fostering agency administrator or reach our platform support team at support@aafcareconnect.com.",
    primaryCta: { label: "Sign In to Portal", to: "/login" },
  },
  about: {
    title: "About AAF CareConnect",
    badge: "Platform Overview",
    description:
      "AAF CareConnect provides accessible, compliant training, CPD tracking, and certificate verification for foster carers, social workers, and fostering agencies.",
    details:
      "Select your dedicated login portal on the home page to access your courses, certificates, and agency workspace.",
    primaryCta: { label: "Sign In to Portal", to: "/login" },
  },
  privacy: {
    title: "Privacy Notice",
    badge: "Data Protection",
    description:
      "AAF CareConnect processes learner, staff, and training records securely for authorised fostering agencies in accordance with UK data protection standards.",
    details:
      "For organisation privacy enquiries, please contact your agency administrator or email support@aafcareconnect.com.",
    primaryCta: { label: "Sign In to Portal", to: "/login" },
  },
  terms: {
    title: "Terms of Use",
    badge: "Platform Terms",
    description:
      "Access to AAF CareConnect portals is restricted to authorised foster carers, learners, trainers, managers, and agency administrators.",
    details:
      "All course materials and issued certificates remain subject to agency compliance and verification policies.",
    primaryCta: { label: "Sign In to Portal", to: "/login" },
  },
};

export default function LandingPage() {
  const [modalKey, setModalKey] = useState(null);
  const activeModal = modalKey ? INFO_MODALS[modalKey] : null;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "AAF CareConnect | Learning & Recruitment for Fostering";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    if (!modalKey) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setModalKey(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalKey]);

  return (
    <div className="aaf-landing">
      <a className="skip" href="#main">
        Skip to content
      </a>

      <header className="top">
        <div className="wrap">
          <a className="brand" href="#home">
            <strong>
              AAF CareConnect<sup>™</sup>
            </strong>
            <span className="script">People. Learning. Brighter Futures.</span>
          </a>
          <nav aria-label="Main navigation">
            <a href="#home">Home</a>
            <a href="#learning">My Learning</a>
            <a href="#courses">Courses</a>
            <a href="#learning">Certificates</a>
            <a className="nav-recruit" href="#recruitment">
              Recruitment
            </a>
            <a href="#support">Support</a>
          </nav>
          <span className="motto">♡ Making a difference, together</span>
        </div>
      </header>

      <main id="main">
        <section className="hero" id="home">
          <div className="wrap">
            <div className="hero-copy">
              <div className="eyebrow">LEARN · DEVELOP · MAKE A DIFFERENCE</div>
              <h1>
                Learning that supports <span>safer, stronger</span> fostering
              </h1>
              <p>
                Accessible, engaging learning for foster carers and children&apos;s social care
                professionals. Build your knowledge, confidence and make a positive difference in
                children&apos;s lives.
              </p>
              <div className="script">
                Better people create brighter futures <span className="heart">♡</span>
              </div>
            </div>

            <div className="access">
              <h2>Choose your access</h2>
              <p>Sign in to your CareConnect portal or explore recruitment.</p>
              <div className="access-grid">
                <article className="access-card">
                  <span className="ico">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="7" r="4" />
                      <path d="M4 21v-3a8 8 0 0 1 16 0v3z" />
                    </svg>
                  </span>
                  <h3>Learner Login</h3>
                  <p>Access your courses, certificates and progress.</p>
                  <Link className="btn" to="/login/learner">
                    Login as Learner →
                  </Link>
                </article>

                <article className="access-card">
                  <span className="ico">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="7" r="3" />
                      <path d="M6 21v-3a6 6 0 0 1 12 0v3zM4 8a3 3 0 0 0 0 6M20 8a3 3 0 0 1 0 6M4 16a4 4 0 0 0-3 4M20 16a4 4 0 0 1 3 4" />
                    </svg>
                  </span>
                  <h3>Foster Carer Login</h3>
                  <p>Continue training, track compliance and learning.</p>
                  <Link className="btn gold" to="/login/foster-carer">
                    Login as Foster Carer →
                  </Link>
                </article>

                <article className="access-card">
                  <span className="ico">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="4" y="3" width="16" height="18" rx="1" />
                      <path d="M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1m-4 6v-3h2v3" />
                    </svg>
                  </span>
                  <h3>Organisation Login</h3>
                  <p>Manage teams, assign training and monitor compliance.</p>
                  <Link className="btn" to="/login/organisation">
                    Login as Organisation →
                  </Link>
                </article>

                <article className="access-card">
                  <span className="ico">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3" y="7" width="18" height="14" rx="2" />
                      <path d="M8 7V4h8v3M3 13h18M10 13v3h4v-3" />
                    </svg>
                  </span>
                  <h3>Recruitment</h3>
                  <p>Fostering jobs and recruitment for partner agencies.</p>
                  <a className="btn gold" href="#recruitment">
                    Explore Recruitment →
                  </a>
                </article>
              </div>
            </div>

            <figure className="hero-photo">
              <img
                src={heroCarerChildImg}
                alt="Illustrative image of a carer and child smiling together"
              />
              <figcaption className="script">
                Stronger children.
                <br />
                Brighter tomorrows. ♡
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="benefits" aria-label="Platform features">
          <div className="wrap">
            <div className="benefit">
              <span className="ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z" />
                </svg>
              </span>
              <div>
                <strong>Personalised Learning Paths</strong>
                <small>Learn at your pace, your way</small>
              </div>
            </div>

            <div className="benefit">
              <span className="ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="4" width="14" height="18" rx="2" />
                  <rect x="9" y="2" width="6" height="4" rx="1" />
                  <path d="M9 10h6m-6 4h6m-6 4h6" />
                </svg>
              </span>
              <div>
                <strong>Compliance Tracking</strong>
                <small>Stay up to date with ease</small>
              </div>
            </div>

            <div className="benefit">
              <span className="ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="6" />
                  <path d="m8 13-2 9 6-3 6 3-2-9" />
                </svg>
              </span>
              <div>
                <strong>Certificates on Completion</strong>
                <small>Evidence your development</small>
              </div>
            </div>

            <div className="benefit">
              <span className="ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="6" y="2" width="12" height="20" rx="2" />
                  <path d="M11 18h2" />
                </svg>
              </span>
              <div>
                <strong>Mobile-Friendly Learning</strong>
                <small>Access anywhere, anytime</small>
              </div>
            </div>

            <div className="benefit">
              <span className="ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="7" r="3" />
                  <path d="M6 21v-3a6 6 0 0 1 12 0v3zM4 8a3 3 0 0 0 0 6M20 8a3 3 0 0 1 0 6M4 16a4 4 0 0 0-3 4M20 16a4 4 0 0 1 3 4" />
                </svg>
              </span>
              <div>
                <strong>Expert-Led Courses</strong>
                <small>For fostering and social care</small>
              </div>
            </div>

            <div className="benefit">
              <span className="ico">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21 3.7 12.8C-2 7 6 0 12 7c6-7 14 0 8.3 5.8z" />
                </svg>
              </span>
              <div>
                <strong>Reflective Practice</strong>
                <small>Time to reflect and grow</small>
              </div>
            </div>
          </div>
        </section>

        <section id="recruitment" className="wrap recruit" aria-labelledby="recruit-title">
          <img
            className="recruit-photo"
            src={recruitConversationImg}
            alt="Illustrative professional recruitment conversation"
            loading="lazy"
          />
          <div className="recruit-intro">
            <h2 id="recruit-title">Recruitment for partner fostering agencies</h2>
            <p>Connecting social workers with fostering opportunities through AAF CareConnect.</p>
            <span className="eligibility">For Social Work England registered professionals</span>
          </div>

          <div className="recruit-option">
            <span className="ico">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="7" r="4" />
                <path d="M4 21v-3a8 8 0 0 1 16 0v3z" />
              </svg>
            </span>
            <h3>For candidates</h3>
            <p>
              Explore social work roles with partner fostering agencies and apply through the
              platform once vacancies are available.
            </p>
            <button
              type="button"
              className="btn outline"
              onClick={() => setModalKey("recruitment-jobs")}
            >
              Explore roles →
            </button>
          </div>

          <div className="recruit-option agency">
            <span className="ico">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="3" width="16" height="18" rx="1" />
                <path d="M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1m-4 6v-3h2v3" />
              </svg>
            </span>
            <h3>For agencies</h3>
            <p>Promote your vacancies and connect with suitably qualified social workers.</p>
            <button
              type="button"
              className="btn outline"
              onClick={() => setModalKey("recruitment-employers")}
            >
              Advertise vacancies →
            </button>
          </div>
        </section>

        <section className="wrap section" id="learning">
          <div className="section-head">
            <div>
              <h2>Learning and professional development</h2>
              <p>Discover featured courses and access your learning portal.</p>
            </div>
            <Link to="/login/learner">Sign in to view all courses →</Link>
          </div>

          <div className="learning-layout">
            <div className="courses" id="courses">
              <article className="course">
                <img
                  src={courseSkillsToFosterImg}
                  alt="Illustrative image of an adult and child"
                  loading="lazy"
                />
                <div className="course-body">
                  <span className="tag">Core</span>
                  <h3>Skills to Foster</h3>
                  <p>Build the essential knowledge and skills for a successful fostering journey.</p>
                  <Link className="btn" to="/login/learner">
                    Explore course →
                  </Link>
                </div>
              </article>

              <article className="course">
                <img
                  src={courseSafeguardingImg}
                  alt="Illustrative image of a child"
                  loading="lazy"
                />
                <div className="course-body">
                  <span className="tag mandatory">Mandatory</span>
                  <h3>Safeguarding Children</h3>
                  <p>Recognise, respond and help keep children safe in all settings.</p>
                  <Link className="btn" to="/login/learner">
                    Explore course →
                  </Link>
                </div>
              </article>

              <article className="course">
                <img
                  src={courseTraumaInformedImg}
                  alt="Illustrative image of balanced stones"
                  loading="lazy"
                />
                <div className="course-body">
                  <span className="tag specialist">Specialist</span>
                  <h3>Trauma-Informed Practice</h3>
                  <p>
                    Understand the impact of trauma and learn how to support healing and resilience.
                  </p>
                  <Link className="btn" to="/login/learner">
                    Explore course →
                  </Link>
                </div>
              </article>
            </div>

            <aside className="portal">
              <h3>Your learning journey</h3>
              <p>Sign in to view your personal dashboard and real-time training progress.</p>
              <ul>
                <li>Course completion and assigned learning</li>
                <li>Certificates and CPD history</li>
                <li>Mandatory training and renewals</li>
                <li>Professional Passport and progression</li>
              </ul>
              <Link className="btn" to="/login">
                Choose your login →
              </Link>
            </aside>

            <aside className="support" id="support">
              <img
                src={supportBrighterFuturesImg}
                alt="Illustrative brighter futures artwork"
                loading="lazy"
              />
              <div className="support-card">
                <h3>Need support?</h3>
                <p>We&apos;re here to help.</p>
                <button
                  type="button"
                  className="btn outline"
                  onClick={() => setModalKey("support")}
                >
                  Contact Support →
                </button>
              </div>
            </aside>
          </div>
        </section>

        <section className="impact" aria-label="Our values">
          <div className="wrap">
            <span>Stronger learners. Brighter outcomes.</span>
            <span>Continuous professional development</span>
            <span>Supporting fostering agencies</span>
            <span>Better futures for children</span>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap">
          <div>
            <strong>AAF CareConnect™</strong>
            <br />
            <small>People. Learning. Brighter Futures.</small>
          </div>
          <div className="links">
            <button type="button" onClick={() => setModalKey("about")}>
              About
            </button>
            <button type="button" onClick={() => setModalKey("privacy")}>
              Privacy
            </button>
            <button type="button" onClick={() => setModalKey("terms")}>
              Terms
            </button>
            <a href="#recruitment">Recruitment</a>
            <button type="button" onClick={() => setModalKey("support")}>
              Contact
            </button>
          </div>
          <small>Making a difference, together.</small>
        </div>
      </footer>

      {activeModal &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setModalKey(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="landing-modal-title"
          >
            <div
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                    {activeModal.badge}
                  </span>
                  <h3 id="landing-modal-title" className="text-lg font-bold text-slate-900 mt-2">
                    {activeModal.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setModalKey(null)}
                  aria-label="Close modal"
                  className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center flex-shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{activeModal.description}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{activeModal.details}</p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalKey(null)}
                  className="h-9 px-4 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                {activeModal.primaryCta && (
                  <Link
                    to={activeModal.primaryCta.to}
                    className="h-9 px-4 rounded-lg bg-[#092b49] !text-white text-xs font-semibold hover:bg-[#164c75] inline-flex items-center justify-center no-underline"
                  >
                    {activeModal.primaryCta.label} →
                  </Link>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
