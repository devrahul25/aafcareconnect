import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";

import carerAndChildImg from "@/assets/landing/hero-carer-child.webp";
import recruitImg from "@/assets/landing/recruit-conversation.webp";
import skillsToFosterImg from "@/assets/landing/course-skills-to-foster.webp";
import safeguardingImg from "@/assets/landing/course-safeguarding.webp";
import traumaInformedImg from "@/assets/landing/course-trauma-informed.webp";
import { useLandingMotion } from "./useLandingMotion";

import "./LandingPage.css";

const SUPPORT_EMAIL = "support@aafcareconnect.com";

const NAV = [
  { href: "#how", label: "How it works" },
  { href: "#courses", label: "Courses" },
  { href: "#agencies", label: "For agencies" },
  { href: "#check", label: "Check a certificate" },
  { href: "#recruitment", label: "Recruitment" },
];

const DOORS = [
  { to: "/login/learner", who: "Learners", what: "Courses, progress and certificates" },
  { to: "/login/foster-carer", who: "Foster carers", what: "Your training and what is due next" },
  { to: "/login/organisation", who: "Organisations", what: "Your people, courses and compliance" },
];

const STEPS = [
  {
    title: "Your agency assigns the course",
    body: "It is waiting in your learning the next time you sign in.",
    record: { label: "Course", value: "Safeguarding Children" },
  },
  {
    title: "You learn when you have the time",
    body: "Videos, reading and handbooks open on a phone or a laptop.",
    record: { label: "Lessons", value: "All complete" },
  },
  {
    title: "You pass the quiz",
    body: "Answer the questions at the end and see how you did straight away.",
    record: { label: "Quiz", value: "Passed" },
  },
  {
    title: "Your certificate is issued",
    body: "Each certificate has its own number, so anyone can check it is real.",
    record: { label: "Certificate", value: "Issued" },
  },
  {
    title: "Your agency sees the renewal coming",
    body: "Certificates close to their expiry date are flagged before they run out.",
    record: { label: "Renewal", value: "Flagged in good time" },
  },
];

const COURSES = [
  {
    title: "Skills to Foster",
    kind: "Core",
    body: "The essential knowledge and skills for starting out in fostering.",
    img: skillsToFosterImg,
    focus: "right",
  },
  {
    title: "Safeguarding Children",
    kind: "Mandatory",
    body: "Recognise concerns, respond well and help keep children safe.",
    img: safeguardingImg,
    focus: "center",
  },
  {
    title: "Trauma-Informed Practice",
    kind: "Specialist",
    body: "How trauma affects children, and how to support healing.",
    img: traumaInformedImg,
    focus: "right",
  },
];

const TEAM = [
  { name: "Carer A", done: 100, status: "Up to date" },
  { name: "Carer B", done: 72, status: "In progress" },
  { name: "Carer C", done: 100, status: "Renewal due", due: true },
  { name: "Carer D", done: 38, status: "In progress" },
];

const NOTICES = {
  about: {
    title: "About AAF CareConnect",
    body: [
      "AAF CareConnect provides training, CPD tracking and certificate checks for foster carers, social workers and fostering agencies.",
      "Sign in through your own portal to reach your courses, certificates or agency workspace.",
    ],
  },
  privacy: {
    title: "Privacy notice",
    body: [
      "AAF CareConnect processes learner, staff and training records securely for authorised fostering agencies in accordance with UK data protection standards.",
      `For privacy questions, contact your agency administrator or email ${SUPPORT_EMAIL}.`,
    ],
  },
  terms: {
    title: "Terms of use",
    body: [
      "Access to AAF CareConnect is restricted to authorised foster carers, learners, trainers, managers and agency administrators.",
      "Course materials and certificates remain subject to agency compliance and verification policies.",
    ],
  },
};

function Seal() {
  const points = Array.from({ length: 48 }, (_, i) => {
    const angle = (i / 48) * Math.PI * 2;
    const radius = i % 2 ? 44 : 49;
    return `${(50 + radius * Math.cos(angle)).toFixed(2)},${(50 + radius * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <polygon points={points} fill="currentColor" />
      <circle cx="50" cy="50" r="35" fill="none" stroke="#f6c453" strokeWidth="1.5" />
      <path d="m35 51 10.5 10.5L66 40" fill="none" stroke="#f6c453" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Notice({ notice, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      // The close button is the only control, so keep focus on it
      if (e.key === "Tab") e.preventDefault();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      opener?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="lp-notice" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="lp-notice-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="lp-notice-title">{notice.title}</h2>
        {notice.body.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <button ref={closeRef} type="button" className="lp-btn lp-btn-navy" onClick={onClose}>
          Close notice
        </button>
      </div>
    </div>,
    document.body
  );
}

export default function LandingPage() {
  const root = useRef(null);
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [noticeKey, setNoticeKey] = useState(null);
  const [certNumber, setCertNumber] = useState("");
  const [closeNotice] = useState(() => () => setNoticeKey(null));

  useLandingMotion(root);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "AAF CareConnect | Fostering training and certificates";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  const checkCertificate = (e) => {
    e.preventDefault();
    const code = certNumber.trim();
    navigate(code ? `/verify/${encodeURIComponent(code)}` : "/verify");
  };

  return (
    <div className="lp" ref={root}>
      <a className="lp-skip" href="#main">
        Skip to content
      </a>

      <header className="lp-top">
        <div className="lp-wrap">
          <a className="lp-brand" href="#main">
            AAF CareConnect<sup>™</sup>
          </a>
          <nav id="lp-nav" className={menuOpen ? "is-open" : ""} aria-label="Main">
            {NAV.map((item) => (
              <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
                {item.label}
              </a>
            ))}
          </nav>
          <Link className="lp-btn lp-btn-navy lp-top-cta" to="/login">
            Sign in
          </Link>
          <button
            type="button"
            className="lp-menu"
            aria-expanded={menuOpen}
            aria-controls="lp-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
        <i className="lp-progress" aria-hidden="true" />
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <h1>Fostering training, with the certificate to prove it.</h1>
              <p>
                Foster carers learn online, pass the quiz and get a certificate. Their agency can see
                who is up to date and who needs a reminder.
              </p>
              <div className="lp-actions">
                <Link className="lp-btn lp-btn-navy" to="/login/learner">
                  Sign in to your training
                </Link>
                <a className="lp-btn lp-btn-line" href="#check">
                  Check a certificate
                </a>
              </div>
            </div>

            <div className="lp-stage" aria-hidden="true">
              <i className="lp-disc" />
              <div className="lp-player">
                <img src={carerAndChildImg} alt="" width="415" height="200" />
                <div className="lp-player-body">
                  <strong>Safeguarding Children</strong>
                  <div className="lp-bar">
                    <i data-hero="bar" />
                  </div>
                  <ul>
                    <li data-hero="lesson">Recognising concerns</li>
                    <li data-hero="lesson">Responding to a child</li>
                    <li data-hero="lesson">Quiz passed</li>
                  </ul>
                </div>
              </div>
              <div className="lp-cert">
                <small>Example certificate</small>
                <b>Certificate of completion</b>
                <span className="lp-cert-name">Your name here</span>
                <span className="lp-cert-course">has completed Safeguarding Children</span>
                <span className="lp-seal">
                  <Seal />
                </span>
              </div>
            </div>
          </div>

          <div className="lp-doors">
            <div className="lp-wrap">
              {DOORS.map((door) => (
                <Link key={door.to} to={door.to}>
                  <span>
                    <strong>{door.who}</strong>
                    <small>{door.what}</small>
                  </span>
                  <em>Sign in</em>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-how" id="how">
          <div className="lp-wrap lp-how-grid">
            <div>
              <h2>One training record, from the first lesson to the renewal</h2>
              <div className="lp-steps">
                <span className="lp-thread" aria-hidden="true">
                  <i />
                </span>
                <ol>
                  {STEPS.map((step) => (
                    <li key={step.title} className="lp-step">
                      <h3>{step.title}</h3>
                      <p>{step.body}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="lp-record-col" aria-hidden="true">
              <div className="lp-record">
                <div className="lp-record-head">
                  <b>Training record</b>
                  <small>Example</small>
                </div>
                {STEPS.map((step) => (
                  <div key={step.record.label} className="lp-record-row">
                    <span>{step.record.label}</span>
                    <strong>{step.record.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="lp-courses" id="courses">
          <div className="lp-wrap">
            <h2>Courses for people who foster</h2>
            <ul>
              {COURSES.map((course) => (
                <li key={course.title}>
                  <Link to="/login/learner">
                    <h3>{course.title}</h3>
                    <p>
                      <b>{course.kind}.</b> {course.body}
                    </p>
                    <span className="lp-course-img">
                      <img src={course.img} alt="" width="120" height="73" loading="lazy" style={{ objectPosition: course.focus }} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="lp-courses-note">
              Your agency chooses your courses. <Link to="/login/learner">Sign in to see yours</Link>.
            </p>
          </div>
        </section>

        <section className="lp-agencies" id="agencies">
          <div className="lp-wrap lp-agencies-grid">
            <div>
              <h2>Agencies see who is up to date without chasing anyone</h2>
              <p>
                Add your carers and staff, assign their courses, and watch progress and certificates
                come in. Managers and trainers get only the access you give them.
              </p>
              <Link className="lp-btn lp-btn-gold" to="/login/organisation">
                Sign in as an organisation
              </Link>
            </div>
            <div className="lp-team" aria-hidden="true">
              <div className="lp-team-head">
                <b>Safeguarding Children</b>
                <small>Example data</small>
              </div>
              {TEAM.map((person) => (
                <div key={person.name} className={person.due ? "lp-team-row is-due" : "lp-team-row"}>
                  <span>{person.name}</span>
                  <div className="lp-bar">
                    <i style={{ width: `${person.done}%` }} />
                  </div>
                  <strong>{person.status}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-check" id="check">
          <div className="lp-wrap lp-check-grid">
            <span className="lp-check-seal">
              <Seal />
            </span>
            <div>
              <h2>Check a certificate is real</h2>
              <p>Type the number printed on any CareConnect certificate. You don&apos;t need an account.</p>
              <form onSubmit={checkCertificate}>
                <label htmlFor="lp-cert-number">Certificate number</label>
                <div>
                  <input
                    id="lp-cert-number"
                    value={certNumber}
                    onChange={(e) => setCertNumber(e.target.value)}
                    autoComplete="off"
                    spellCheck="false"
                  />
                  <button type="submit" className="lp-btn lp-btn-navy">
                    Check certificate
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        <section className="lp-recruit" id="recruitment">
          <div className="lp-wrap lp-recruit-grid">
            <div>
              <h2>Social work jobs with fostering agencies are coming soon</h2>
              <img
                src={recruitImg}
                alt="A social care professional smiling during a conversation"
                width="376"
                height="145"
                loading="lazy"
              />
            </div>
            <div className="lp-recruit-who">
              <h3>Social workers</h3>
              <p>
                If you are registered with Social Work England, you will be able to find roles with
                partner fostering agencies and apply here.
              </p>
              <h3>Fostering agencies</h3>
              <p>
                You will be able to advertise vacancies and hear from qualified social workers.
              </p>
              <a className="lp-btn lp-btn-line" href={`mailto:${SUPPORT_EMAIL}?subject=Recruitment`}>
                Email us about recruitment
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <div className="lp-help" id="support">
            <h2>Can&apos;t sign in?</h2>
            <p>
              <Link to="/forgot-password">Reset your password</Link>, ask your agency administrator,
              or email <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
            </p>
          </div>
          <div className="lp-foot-row">
            <span>AAF CareConnect™</span>
            <div>
              <button type="button" onClick={() => setNoticeKey("about")}>About</button>
              <button type="button" onClick={() => setNoticeKey("privacy")}>Privacy</button>
              <button type="button" onClick={() => setNoticeKey("terms")}>Terms</button>
            </div>
          </div>
        </div>
      </footer>

      {noticeKey && <Notice notice={NOTICES[noticeKey]} onClose={closeNotice} />}
    </div>
  );
}
