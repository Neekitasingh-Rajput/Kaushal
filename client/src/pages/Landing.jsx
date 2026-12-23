// Public landing page. It is designed to fit one screen on any device, without scrolling.
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { useAuth } from '../context/contexts';

const STEPS = [
  ['book', 'Learn', 'Role-based paths in the right order.'],
  ['clipboard', 'Assess', 'Every attempt is kept and reviewed.'],
  ['shield', 'Verify', 'Skills are confirmed with evidence.'],
  ['history', 'Revalidate', 'Keep skills current as work changes.'],
];

/** An illustration of skill levels rising, drawn in SVG. It is not live data. */
function HeroArt() {
  const bars = [['Safety', 118, '#4f46e5'], ['ESD', 150, '#0d9488'], ['Wiring', 186, '#d97706'], ['Testing', 228, '#e11d48']];
  return (
    <svg viewBox="0 0 420 330" className="hero-art" role="img" aria-label="Illustration of rising skill levels">
      <circle cx="232" cy="160" r="150" fill="#eef0ff" />
      <circle cx="350" cy="62" r="34" fill="#ffc53d" />
      {bars.map(([name, height, colour], i) => (
        <g key={name} transform={`translate(${56 + i * 82} 0)`}>
          <rect y={288 - height} width="58" height={height} rx="16" fill={colour} />
          <circle cx="29" cy={288 - height + 30} r="14" fill="#fff" />
          <path d={`M22 ${288 - height + 30}l5 5 9-10`} fill="none" stroke={colour} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <text x="29" y="312" textAnchor="middle" fontSize="13" fontWeight="700" fill="#3b3560">{name}</text>
        </g>
      ))}
      <path d="M62 150C130 140 170 118 215 96s80-32 108-34" fill="none" stroke="#1e1b4b" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
    </svg>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const enter = user ? '/app' : '/login';
  return (
    <div className="landing">
      <header>
        <Logo />
        <Link className="btn btn-primary" to={enter}>{user ? 'Open dashboard' : 'Sign in'}</Link>
      </header>
      <main className="hero">
        <div>
          <span className="eyebrow">Skills, training and competency</span>
          <h1>Grow every skill. <em>Prove</em> every skill.</h1>
          <p>Kaushal turns training into verified capability: learn, assess, verify, and see clearly who is ready.</p>
          <Link className="btn btn-accent btn-lg" to={enter}>{user ? 'Continue' : 'Get started'} <Icon name="arrow" /></Link>
        </div>
        <HeroArt />
      </main>
      <footer>
        <ul className="steps">
          {STEPS.map(([icon, title, text]) => (
            <li key={title}>
              <span className="stat-icon teal"><Icon name={icon} size={20} /></span>
              <span><strong>{title}</strong><small>{text}</small></span>
            </li>
          ))}
        </ul>
        <p>Demo system. All people and records are fictional.</p>
      </footer>
    </div>
  );
}
